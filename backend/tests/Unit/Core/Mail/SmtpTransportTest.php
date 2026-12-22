<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Mail;

use Kcms\Core\Mail\PublicApi\DeliverMailFailure;
use Kcms\Core\Mail\PublicApi\DeliveryStep;
use Kcms\Core\Mail\PublicApi\MailEncryption;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\OutgoingMail;
use Kcms\Core\Mail\PublicApi\SmtpTransport;
use Kcms\Tests\Unit\Core\Mail\Fixtures\MailFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class SmtpTransportTest extends TestCase
{
    public function testAnUnreachableServerFailsAtConnectingAndIsLoggedWithoutThePassword(): void
    {
        $logger = new RecordingLogger();
        // Nothing listens on the discard port of the local host.
        $settings = MailSettings::parse('127.0.0.1', 9, MailEncryption::None, 'kcms', 's3cret', 'kcms@verein.example');
        self::assertInstanceOf(MailSettings::class, $settings);

        $failure = new SmtpTransport($logger)->deliver($settings, new OutgoingMail('kcms@verein.example', null, MailFixtures::recipient('anna@verein.example'), 'Test', 'Text', []));

        self::assertInstanceOf(DeliverMailFailure::class, $failure);
        self::assertSame(DeliveryStep::Connect, $failure->step);
        self::assertSame(['SMTP delivery failed'], $logger->messages());
        self::assertIsString($logger->records[0]['context']['explanation'] ?? null);
        self::assertStringNotContainsString('s3cret', print_r($logger->records, true));
    }
}
