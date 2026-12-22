<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Mail;

use Kcms\Core\Mail\PublicApi\MailEncryption;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\MailSettingsInvalid;
use Kcms\Tests\Unit\Core\Mail\Fixtures\MailFixtures;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class MailSettingsTest extends TestCase
{
    /**
     * @param array{string, int, string, string, string} $values host, port, username, password, sender address
     */
    #[DataProvider('refusedValues')]
    public function testRefusedValuesNameTheirField(array $values, MailSettingsInvalid $expected): void
    {
        [$host, $port, $username, $password, $senderAddress] = $values;

        self::assertSame($expected, MailSettings::parse($host, $port, MailEncryption::StartTls, $username, $password, $senderAddress));
    }

    /**
     * @return iterable<string, array{array{string, int, string, string, string}, MailSettingsInvalid}>
     */
    public static function refusedValues(): iterable
    {
        yield 'host with a space' => [['smtp verein', 587, '', '', 'kcms@verein.example'], MailSettingsInvalid::HostInvalid];

        yield 'empty host' => [['', 587, '', '', 'kcms@verein.example'], MailSettingsInvalid::HostInvalid];

        yield 'port 0' => [['smtp.verein.example', 0, '', '', 'kcms@verein.example'], MailSettingsInvalid::PortInvalid];

        yield 'port above 65535' => [['smtp.verein.example', 65536, '', '', 'kcms@verein.example'], MailSettingsInvalid::PortInvalid];

        yield 'user name with a line break' => [['smtp.verein.example', 587, "kcms\r\n", '', 'kcms@verein.example'], MailSettingsInvalid::UsernameInvalid];

        yield 'password with a NUL byte' => [['smtp.verein.example', 587, 'kcms', "s3\0cret", 'kcms@verein.example'], MailSettingsInvalid::PasswordInvalid];

        yield 'sender without a domain' => [['smtp.verein.example', 587, '', '', 'kcms'], MailSettingsInvalid::SenderAddressInvalid];
    }

    public function testTheBatchSizeLiesBetweenOneAndFiveHundred(): void
    {
        $parse = static fn (int $batchSize): mixed => MailSettings::parse('smtp.verein.example', 587, MailEncryption::StartTls, '', '', 'kcms@verein.example', [], $batchSize);

        self::assertSame(MailSettingsInvalid::BatchSizeInvalid, $parse(0));
        self::assertSame(MailSettingsInvalid::BatchSizeInvalid, $parse(501));
        self::assertSame(1, MailFixtures::settings(batchSize: 1)->batchSize);
        self::assertSame(500, MailFixtures::settings(batchSize: 500)->batchSize);
        self::assertSame(50, MailFixtures::settings()->batchSize);
        self::assertSame(120, MailFixtures::settings(batchSize: 120)->withPasswordOf(null)->batchSize);
    }

    public function testThePasswordOfOtherSettingsCanBeKept(): void
    {
        $kept = MailFixtures::settings('', host: 'smtp2.verein.example')->withPasswordOf(MailFixtures::settings('s3cret'));

        self::assertSame(['smtp2.verein.example', 's3cret'], [$kept->host, $kept->password]);
        self::assertFalse(MailFixtures::settings('s3cret')->withPasswordOf(null)->hasPassword());
    }

    public function testTheDebugOutputHidesThePassword(): void
    {
        self::assertStringNotContainsString('s3cret', print_r(MailFixtures::settings('s3cret'), true));
    }
}
