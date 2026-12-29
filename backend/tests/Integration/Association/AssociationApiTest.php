<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Association;

use Kcms\App\Composition\AssociationSenderIdentity;
use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\FormFile;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\MailSettingsStore;
use Kcms\Core\Rendering\PublicApi\TextRenderer;
use Kcms\Features\Association\Domain\PublicApi\AssociationNameLookup;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\MailFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingTransport;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Association\Fixtures\Png;
use Psr\Log\NullLogger;

/**
 * The name, the addresses, the favicon, and the colour theme of the
 * association through the kernel. Every API response is checked against
 * the bundled spec.
 *
 * @internal
 *
 * @coversNothing
 */
final class AssociationApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string ORIGIN = 'https://kcms.test';

    private TemporaryDirectory $data;

    /** @var list<Kernel> */
    private array $kernels = [];

    private int $lastSendLogId = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->setAsideAccessRows();
        $connection = $this->persistence->connection();
        $lastSendLogId = $connection->fetchOne('SELECT MAX(id) FROM core_mail_send_log');
        $this->lastSendLogId = is_numeric($lastSendLogId) ? (int) $lastSendLogId : 0;
        $this->data = new TemporaryDirectory();
        self::assertNull(new ConfigurationStore($this->data->path.'/config')->write('installation', ['progress' => 'installed']));
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Anna', self::PASSWORD));
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            // The log's shutdown hook keeps the kernel and its connection
            // alive until the process ends, so close it per test.
            $kernel->persistence()?->connection()->close();
        }
        $connection->executeStatement('DELETE FROM core_mail_send_log WHERE id > ?', [$this->lastSendLogId]);
        $this->restoreAccessRows();
        $this->data->remove();
        parent::tearDown();
    }

    public function testAnyoneReadsTheName(): void
    {
        $response = $this->call('v1/association.name.get');

        self::assertSame(200, $response->status);
        self::assertSame(['name' => null], self::body($response));

        $this->call('v1/association.settings.save', ['name' => 'Corps Beispiel', 'addresses' => [], 'theme' => 'violet'], $this->login());

        self::assertSame(['name' => 'Corps Beispiel'], self::body($this->call('v1/association.name.get')));
    }

    public function testTheNameNeedsTheOriginOfTheInstallation(): void
    {
        self::assertSame(403, $this->call('v1/association.name.get', origin: 'https://evil.example')->status);
    }

    public function testTheSettingsNeedThePermission(): void
    {
        self::assertSame(401, $this->call('v1/association.settings.get')->status);

        $token = $this->login();
        $this->persistence->connection()->executeStatement('UPDATE access_user SET admin_at = NULL');

        self::assertSame(403, $this->call('v1/association.settings.get', token: $token)->status);
        self::assertSame(403, $this->call('v1/association.settings.save', ['name' => 'Corps Beispiel', 'addresses' => [], 'theme' => 'violet'], $token)->status);
        self::assertSame('', $this->kernel()->configuration()->instanceTheme());
        self::assertSame(0, $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM association'));
    }

    public function testWithoutSettingsThereIsNoNameAndNoAddress(): void
    {
        $response = $this->call('v1/association.settings.get', token: $this->login());

        self::assertSame(200, $response->status);
        self::assertSame(['name' => null, 'addresses' => [], 'favicon' => null, 'theme' => 'violet'], self::body($response));
    }

    public function testAnAdministratorSavesTheNameTheAddressesAndTheTheme(): void
    {
        $token = $this->login();

        $response = $this->call('v1/association.settings.save', ['name' => ' Corps Beispiel ', 'addresses' => ['HTTPS://KCMS.test:443', 'http://localhost:5173'], 'theme' => 'green'], $token);

        self::assertSame(200, $response->status);
        $saved = ['name' => 'Corps Beispiel', 'addresses' => ['https://kcms.test', 'http://localhost:5173'], 'favicon' => null, 'theme' => 'green'];
        self::assertSame($saved, self::body($response));
        self::assertSame($saved, self::body($this->call('v1/association.settings.get', token: $token)));
        self::assertEquals(new AssociationNameLookup('Corps Beispiel'), $this->kernel()->association()?->name());
        self::assertSame(['https://kcms.test', 'http://localhost:5173'], $this->kernel()->configuration()->instanceOrigins());
        self::assertSame('green', $this->kernel()->configuration()->instanceTheme());
        self::assertStringStartsWith('"green-', $this->kernel()->respondToContent(new Request('GET', '/content/appearance/theme.css'))->header('ETag') ?? '');
    }

    public function testAnUnknownThemeIsRefusedAtItsField(): void
    {
        $response = $this->call('v1/association.settings.save', ['name' => null, 'addresses' => [], 'theme' => 'plaid'], $this->login());

        $problem = self::body($response);
        self::assertSame(400, $response->status);
        self::assertIsArray($problem['errors']);
        self::assertIsArray($problem['errors'][0]);
        self::assertSame('/theme', $problem['errors'][0]['pointer']);
        self::assertSame('', $this->kernel()->configuration()->instanceTheme());
    }

    public function testOnceAddressesAreStoredOnlyTheyAreAccepted(): void
    {
        $token = $this->login();
        $this->call('v1/association.settings.save', ['name' => null, 'addresses' => [self::ORIGIN], 'theme' => 'violet'], $token);

        self::assertSame(403, $this->call('v1/association.settings.get', token: $token, origin: 'https://other.kcms.test', host: 'other.kcms.test')->status);
        self::assertSame(200, $this->call('v1/association.settings.get', token: $token)->status);
    }

    public function testAListWithoutTheOriginOfTheRequestIsRefused(): void
    {
        $token = $this->login();

        $response = $this->call('v1/association.settings.save', ['name' => 'Corps Beispiel', 'addresses' => ['https://verein.example'], 'theme' => 'violet'], $token);

        $problem = self::body($response);
        self::assertSame(400, $response->status);
        self::assertIsArray($problem['errors']);
        self::assertIsArray($problem['errors'][0]);
        self::assertSame('/addresses', $problem['errors'][0]['pointer']);
        self::assertSame([], $this->kernel()->configuration()->instanceOrigins());
        self::assertSame(0, $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM association'));
    }

    public function testARefusedAddressIsReportedAtItsField(): void
    {
        $response = $this->call('v1/association.settings.save', ['name' => null, 'addresses' => ['http://verein.example', self::ORIGIN], 'theme' => 'violet'], $this->login());

        $problem = self::body($response);
        self::assertSame(400, $response->status);
        self::assertIsArray($problem['errors']);
        self::assertIsArray($problem['errors'][0]);
        self::assertSame('/addresses/0', $problem['errors'][0]['pointer']);
    }

    public function testAnEmptyListAcceptsTheRequestOriginAgain(): void
    {
        $token = $this->login();
        $this->call('v1/association.settings.save', ['name' => null, 'addresses' => [self::ORIGIN], 'theme' => 'violet'], $token);

        self::assertSame(['name' => null, 'addresses' => [], 'favicon' => null, 'theme' => 'violet'], self::body($this->call('v1/association.settings.save', ['name' => null, 'addresses' => [], 'theme' => 'violet'], $token)));
        self::assertSame(200, $this->call('v1/association.settings.get', token: $token, origin: 'https://other.kcms.test', host: 'other.kcms.test')->status);
    }

    public function testMailsComeFromTheAssociation(): void
    {
        $this->call('v1/association.settings.save', ['name' => 'Corps Beispiel', 'addresses' => [], 'theme' => 'violet'], $this->login());
        $transport = new RecordingTransport();

        $mailer = $this->mailer($transport);
        self::assertNull($mailer->send($mailer->testMail(MailFixtures::recipient(self::EMAIL, 'Anna'))));

        [, $mail] = $transport->sent[0];
        self::assertSame(['kcms@verein.example', 'Corps Beispiel', 'Testmail von Corps Beispiel'], [$mail->senderAddress, $mail->senderName, $mail->subject]);
        self::assertStringContainsString("\n-- \nCorps Beispiel\n", $mail->body);
    }

    public function testWithoutANameMailsNameKcms(): void
    {
        $transport = new RecordingTransport();

        $mailer = $this->mailer($transport);
        self::assertNull($mailer->send($mailer->testMail(MailFixtures::recipient(self::EMAIL, 'Anna'))));

        [, $mail] = $transport->sent[0];
        self::assertNull($mail->senderName);
        self::assertStringContainsString("\n-- \nKCMS\n", $mail->body);
    }

    public function testAnAdministratorUploadsTheFaviconThatAnyoneGets(): void
    {
        $request = new Request('GET', '/content/association/favicon', ['host' => 'kcms.test'], remoteAddress: '192.0.2.10');
        self::assertSame(404, $this->kernel()->respondToContent($request)->status);
        $token = $this->login();
        $this->call('v1/association.settings.save', ['name' => 'Corps Beispiel', 'addresses' => [], 'theme' => 'green'], $token);
        $png = Png::of(256, 256);

        $uploaded = $this->upload($png, $token);

        self::assertSame(200, $uploaded->status);
        $settings = ['name' => 'Corps Beispiel', 'addresses' => [], 'favicon' => hash('sha256', $png), 'theme' => 'green'];
        self::assertSame($settings, self::body($uploaded));
        self::assertSame($settings, self::body($this->call('v1/association.settings.get', token: $token)));
        self::assertSame($settings, self::body($this->call('v1/association.settings.save', ['name' => 'Corps Beispiel', 'addresses' => [], 'theme' => 'green'], $token)));
        $response = $this->kernel()->respondToContent($request);
        self::assertSame(200, $response->status);
        self::assertSame('image/png', $response->header('Content-Type'));
        self::assertSame('no-cache', $response->header('Cache-Control'));
        self::assertSame('"'.hash('sha256', $png).'"', $response->header('ETag'));
        self::assertSame($png, file_get_contents($response->file->path ?? ''));
    }

    public function testUploadingTheFaviconNeedsThePermission(): void
    {
        self::assertSame(401, $this->upload(Png::of(32, 32), null)->status);

        $token = $this->login();
        $this->persistence->connection()->executeStatement('UPDATE access_user SET admin_at = NULL');

        self::assertSame(403, $this->upload(Png::of(32, 32), $token)->status);
        self::assertFileDoesNotExist($this->paths()->storageDirectory().'/core/association/favicon.png');
    }

    public function testAnAdministratorRemovesTheFavicon(): void
    {
        $token = $this->login();
        $this->call('v1/association.settings.save', ['name' => 'Corps Beispiel', 'addresses' => [], 'theme' => 'green'], $token);
        self::assertSame(200, $this->upload(Png::of(32, 32), $token)->status);
        $settings = ['name' => 'Corps Beispiel', 'addresses' => [], 'favicon' => null, 'theme' => 'green'];

        $removed = $this->call('v1/association.favicon.remove', token: $token);

        self::assertSame(200, $removed->status);
        self::assertSame($settings, self::body($removed));
        self::assertSame($settings, self::body($this->call('v1/association.settings.get', token: $token)));
        $request = new Request('GET', '/content/association/favicon', ['host' => 'kcms.test'], remoteAddress: '192.0.2.10');
        self::assertSame(404, $this->kernel()->respondToContent($request)->status);
        self::assertSame($settings, self::body($this->call('v1/association.favicon.remove', token: $token)));
    }

    public function testRemovingTheFaviconNeedsThePermission(): void
    {
        $token = $this->login();
        self::assertSame(200, $this->upload(Png::of(32, 32), $token)->status);

        self::assertSame(401, $this->call('v1/association.favicon.remove')->status);
        $this->persistence->connection()->executeStatement('UPDATE access_user SET admin_at = NULL');
        self::assertSame(403, $this->call('v1/association.favicon.remove', token: $token)->status);
        self::assertFileExists($this->paths()->storageDirectory().'/core/association/favicon.png');
    }

    public function testARefusedFaviconIsReportedAtTheFile(): void
    {
        $token = $this->login();

        foreach (['no image', Png::of(64, 32), Png::of(512, 512), Png::of(32, 32).str_repeat("\0", 200 * 1024)] as $bytes) {
            $response = $this->upload($bytes, $token);

            $problem = self::body($response);
            self::assertSame(400, $response->status);
            self::assertIsArray($problem['errors']);
            self::assertIsArray($problem['errors'][0]);
            self::assertSame('/file', $problem['errors'][0]['pointer']);
        }
    }

    public function testAFaviconLargerThanTheHostAcceptsIsTooLarge(): void
    {
        self::assertSame(413, $this->upload('', $this->login(), UPLOAD_ERR_INI_SIZE)->status);
    }

    private function upload(string $bytes, ?string $token, int $error = UPLOAD_ERR_OK): Response
    {
        $path = $this->data->path.'/upload';
        file_put_contents($path, $bytes);
        $headers = ['host' => 'kcms.test', 'origin' => self::ORIGIN, 'content-type' => 'multipart/form-data; boundary=kcms'];
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }
        $response = $this->kernel()->respondToApi(new Request(
            'POST',
            '/api/v1/association.favicon.upload',
            $headers,
            remoteAddress: '192.0.2.10',
            formFields: ['meta' => '{}'],
            formFiles: ['file' => new FormFile('logo.png', $path, strlen($bytes), $error)],
        ));
        ApiSpecification::bundled()->assertResponseMatches('v1/association.favicon.upload', $response);

        return $response;
    }

    private function mailer(RecordingTransport $transport): Mailer
    {
        $kernel = $this->kernel();
        $paths = $this->paths();
        $settings = new MailSettingsStore(new ConfigurationStore($paths->configDirectory()), $paths, new NullLogger());
        self::assertInstanceOf(MailSettings::class, $settings->save(MailFixtures::settings('', username: '')));
        $association = $kernel->association();
        self::assertNotNull($association);

        return new Mailer(
            $settings,
            $transport,
            new TextRenderer($this->data->path.'/latte', $paths->backendDirectory().'/src', new NullLogger()),
            new AssociationSenderIdentity($association, new NullLogger()),
            $this->persistence,
            new FrozenClock(),
            new NullLogger(),
            90,
        );
    }

    private function login(): string
    {
        $response = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);
        self::assertSame(1, preg_match('/^__Host-kcms-session=([A-Za-z0-9_-]{43});/', $response->header('Set-Cookie') ?? '', $match));

        return $match[1];
    }

    /**
     * @param array<string, mixed> $body
     */
    private function call(string $operation, array $body = [], ?string $token = null, string $origin = self::ORIGIN, string $host = 'kcms.test'): Response
    {
        $headers = ['host' => $host, 'origin' => $origin, 'content-type' => 'application/json'];
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }
        $response = $this->kernel()->respondToApi(new Request('POST', '/api/'.$operation, $headers, json_encode((object) $body, JSON_THROW_ON_ERROR), remoteAddress: '192.0.2.10'));
        if (!in_array($response->status, [404, 503], true)) {
            ApiSpecification::bundled()->assertResponseMatches($operation, $response);
        }

        return $response;
    }

    private function kernel(): Kernel
    {
        // Without MAIL_HOST, so the development fallback to Mailpit does
        // not configure mail behind the tests' back.
        $environment = array_filter(getenv(), is_string(...));
        unset($environment['MAIL_HOST'], $environment['MAIL_PORT']);
        $kernel = Kernel::open($this->paths(), $environment);
        self::assertInstanceOf(Kernel::class, $kernel);
        // Its log is flushed and removed in tearDown(), before shutdown.
        $this->kernels[] = $kernel;

        return $kernel;
    }

    private function paths(): InstallationPaths
    {
        return ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->data->path, InstallationPaths::DEVELOPMENT_RELEASE);
    }

    /**
     * @return array<mixed>
     */
    private static function body(Response $response): array
    {
        $body = json_decode($response->body, true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($body);

        return $body;
    }
}
