<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Mail\Fixtures;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Mail\PublicApi\MailEncryption;
use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\MailSettingsStore;
use Kcms\Core\Mail\PublicApi\Recipient;
use Kcms\Core\Mail\PublicApi\SenderIdentity;
use Kcms\Core\Mail\PublicApi\Transport;
use Kcms\Core\Rendering\PublicApi\TextRenderer;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\Assert;
use Psr\Log\NullLogger;

/**
 * Mail value objects that tests build from values known to be valid. A
 * refused value fails the test.
 */
final class MailFixtures
{
    private function __construct() {}

    /**
     * @param list<array{name: string, value: string}> $headers
     */
    public static function settings(
        string $password = 's3cret',
        array $headers = [],
        string $host = 'smtp.verein.example',
        string $username = 'kcms@verein.example',
        int $batchSize = MailSettings::DEFAULT_BATCH_SIZE,
    ): MailSettings {
        $settings = MailSettings::parse($host, 587, MailEncryption::StartTls, $username, $password, 'kcms@verein.example', $headers, $batchSize);
        Assert::assertInstanceOf(MailSettings::class, $settings);

        return $settings;
    }

    /**
     * A mailer with the settings in the config directory of the paths and
     * templates from backend/src. Without a persistence, the database is
     * unreachable, so the send log records nothing; that never fails a
     * send.
     */
    public static function mailer(InstallationPaths $paths, Transport $transport, ?string $senderName = null, ?Persistence $persistence = null): Mailer
    {
        $sender = new readonly class($senderName) implements SenderIdentity {
            public function __construct(private ?string $senderName) {}

            public function name(): ?string
            {
                return $this->senderName;
            }
        };

        return new Mailer(
            new MailSettingsStore(new ConfigurationStore($paths->configDirectory()), $paths, new NullLogger()),
            $transport,
            new TextRenderer($paths->cacheDirectory().'/latte', dirname(__DIR__, 5).'/src', new NullLogger()),
            $sender,
            $persistence ?? new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true),
            new FrozenClock(),
            new NullLogger(),
            90,
        );
    }

    /**
     * Saves the settings of MailFixtures::settings() to the config
     * directory of the paths, so mail is configured.
     */
    public static function configure(InstallationPaths $paths): void
    {
        Assert::assertInstanceOf(MailSettings::class, new MailSettingsStore(new ConfigurationStore($paths->configDirectory()), $paths, new NullLogger())->save(self::settings()));
    }

    public static function recipient(string $address, ?string $name = null): Recipient
    {
        $recipient = Recipient::parse($address, $name);
        Assert::assertInstanceOf(Recipient::class, $recipient);

        return $recipient;
    }
}
