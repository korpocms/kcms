<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Mail;

use Kcms\Core\Configuration\PublicApi\ConfigurationLookup;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Mail\PublicApi\MailEncryption;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\MailSettingsLookup;
use Kcms\Core\Mail\PublicApi\MailSettingsStore;
use Kcms\Core\Mail\PublicApi\ReadMailSettingsFailure;
use Kcms\Core\Mail\PublicApi\SaveMailSettingsFailure;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\MailFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class MailSettingsStoreTest extends TestCase
{
    private const array ENVIRONMENT = ['MAIL_HOST' => 'mailpit', 'MAIL_PORT' => '1025'];

    private TemporaryDirectory $temporary;

    private RecordingLogger $logger;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
        $this->logger = new RecordingLogger();
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testWithoutAFileNoMailServerIsConfigured(): void
    {
        self::assertNull($this->read('1.0.0'));
    }

    public function testSettingsSurviveARoundTrip(): void
    {
        $settings = MailFixtures::settings('s3cret', [['name' => 'BIMI-Selector', 'value' => 'v=BIMI1; s=kcms']]);
        self::assertSame($settings, $this->store('1.0.0')->save($settings));

        self::assertEquals($settings, $this->read('1.0.0'));
        self::assertEquals(new ConfigurationLookup([
            'host' => 'smtp.verein.example',
            'port' => 587,
            'encryption' => 'starttls',
            'username' => 'kcms@verein.example',
            'password' => 's3cret',
            'sender_address' => 'kcms@verein.example',
            'headers' => [['name' => 'BIMI-Selector', 'value' => 'v=BIMI1; s=kcms']],
            'batch_size' => 50,
        ]), $this->files()->read('mail'));
    }

    public function testAFileWithoutBatchSizeHasTheDefault(): void
    {
        self::assertNull($this->files()->write('mail', [
            'host' => 'smtp.verein.example',
            'port' => 587,
            'encryption' => 'starttls',
            'username' => '',
            'password' => '',
            'sender_address' => 'kcms@verein.example',
            'headers' => [],
        ]));

        self::assertSame(MailSettings::DEFAULT_BATCH_SIZE, $this->read('1.0.0')?->batchSize);
    }

    public function testTheBatchSizeSurvivesARoundTrip(): void
    {
        self::assertInstanceOf(MailSettings::class, $this->store('1.0.0')->save(MailFixtures::settings(batchSize: 120)));

        self::assertSame(120, $this->read('1.0.0')?->batchSize);
    }

    public function testThePasswordIsKeptOnRequest(): void
    {
        self::assertInstanceOf(MailSettings::class, $this->store('1.0.0')->save(MailFixtures::settings('s3cret')));

        $saved = $this->store('1.0.0')->save(MailFixtures::settings('', host: 'smtp2.verein.example'), keepPassword: true);

        self::assertInstanceOf(MailSettings::class, $saved);
        self::assertSame(['smtp2.verein.example', 's3cret'], [$saved->host, $saved->password]);
        self::assertSame('s3cret', $this->read('1.0.0')?->password);
    }

    public function testAnEmptyPasswordClearsIt(): void
    {
        self::assertInstanceOf(MailSettings::class, $this->store('1.0.0')->save(MailFixtures::settings('s3cret')));

        self::assertInstanceOf(MailSettings::class, $this->store('1.0.0')->save(MailFixtures::settings('')));

        self::assertFalse($this->read('1.0.0')?->hasPassword());
    }

    public function testKeepingThePasswordWithoutAFileKeepsNone(): void
    {
        $saved = $this->store('development', self::ENVIRONMENT)->save(MailFixtures::settings('ignored'), keepPassword: true);

        self::assertInstanceOf(MailSettings::class, $saved);
        self::assertSame('', $saved->password);
    }

    public function testKeepingThePasswordOfAnUnreadableFileFails(): void
    {
        self::assertNull($this->files()->write('mail', ['host' => 'smtp.verein.example']));

        self::assertSame(SaveMailSettingsFailure::StoredSettingsUnreadable, $this->store('1.0.0')->save(MailFixtures::settings(), keepPassword: true));
        self::assertInstanceOf(MailSettings::class, $this->store('1.0.0')->save(MailFixtures::settings()));
    }

    public function testSavingLogsHeaderNamesOnlyWhenTheyChange(): void
    {
        $settings = MailFixtures::settings('s3cret', [['name' => 'BIMI-Selector', 'value' => 'v=BIMI1; s=kcms']]);
        $store = $this->store('1.0.0');

        self::assertInstanceOf(MailSettings::class, $store->save($settings));
        self::assertInstanceOf(MailSettings::class, $store->save($settings, keepPassword: true));

        self::assertSame(['Mail settings changed', 'Mail settings changed'], $this->logger->messages());
        self::assertSame(['BIMI-Selector'], $this->logger->records[0]['context']['headers'] ?? null);
        self::assertArrayNotHasKey('headers', $this->logger->records[1]['context']);
        self::assertSame([true, false], [$this->logger->records[0]['context']['passwordChanged'] ?? null, $this->logger->records[1]['context']['passwordChanged'] ?? null]);
        self::assertStringNotContainsString('s3cret', print_r($this->logger->records, true));
        self::assertStringNotContainsString('v=BIMI1', print_r($this->logger->records, true));
    }

    public function testTheDevelopmentReleaseFallsBackToMailpit(): void
    {
        $settings = $this->read('development', self::ENVIRONMENT);

        self::assertNotNull($settings);
        self::assertSame(['mailpit', 1025, MailEncryption::None, '', ''], [$settings->host, $settings->port, $settings->encryption, $settings->username, $settings->password]);
    }

    public function testAnInvalidEnvironmentIsReported(): void
    {
        self::assertSame(ReadMailSettingsFailure::EnvironmentInvalid, $this->store('development', ['MAIL_HOST' => 'mail pit'])->read());
    }

    public function testOtherReleasesNeverReadTheEnvironment(): void
    {
        self::assertNull($this->read('1.0.0', self::ENVIRONMENT));
    }

    public function testTheFileWinsOverTheEnvironment(): void
    {
        self::assertInstanceOf(MailSettings::class, $this->store('development', self::ENVIRONMENT)->save(MailFixtures::settings()));

        self::assertSame('smtp.verein.example', $this->read('development', self::ENVIRONMENT)?->host);
    }

    public function testAnInvalidFileIsReported(): void
    {
        self::assertNull($this->files()->write('mail', [
            'host' => 'smtp.verein.example', 'port' => 587, 'encryption' => 'starttls', 'username' => 'u',
            'password' => 's3cret', 'sender_address' => 'not an address', 'headers' => [],
        ]));

        self::assertSame(ReadMailSettingsFailure::FileInvalid, $this->store('1.0.0')->read());
    }

    public function testAMalformedFileIsReported(): void
    {
        mkdir($this->temporary->path.'/config', recursive: true);
        file_put_contents($this->temporary->path.'/config/mail.php', '<?php return [');

        self::assertSame(ReadMailSettingsFailure::FileMalformed, $this->store('1.0.0')->read());
    }

    /**
     * @param array<string, string> $environment
     */
    private function read(string $release, array $environment = []): ?MailSettings
    {
        $lookup = $this->store($release, $environment)->read();
        self::assertInstanceOf(MailSettingsLookup::class, $lookup);

        return $lookup->settings;
    }

    /**
     * @param array<string, string> $environment
     */
    private function store(string $release, array $environment = []): MailSettingsStore
    {
        return new MailSettingsStore(
            $this->files(),
            ConfigurationFixtures::paths('/srv/kcms/code', $this->temporary->path, $release),
            $this->logger,
            $environment,
        );
    }

    private function files(): ConfigurationStore
    {
        return new ConfigurationStore($this->temporary->path.'/config');
    }
}
