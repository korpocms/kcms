<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Mail\Fixtures;

use Kcms\Core\Mail\PublicApi\MailEncryption;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\Recipient;
use PHPUnit\Framework\Assert;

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
    ): MailSettings {
        $settings = MailSettings::parse($host, 587, MailEncryption::StartTls, $username, $password, 'kcms@verein.example', $headers);
        Assert::assertInstanceOf(MailSettings::class, $settings);

        return $settings;
    }

    public static function recipient(string $address, ?string $name = null): Recipient
    {
        $recipient = Recipient::parse($address, $name);
        Assert::assertInstanceOf(Recipient::class, $recipient);

        return $recipient;
    }
}
