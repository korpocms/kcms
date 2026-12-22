<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Mail\Internal\PhpMailerTransport;
use Kcms\Core\Mail\Internal\SendSmtpFailure;
use Kcms\Core\Mail\Internal\SmtpMessage;
use Kcms\Core\Mail\Internal\SmtpSecurity;
use Kcms\Core\Mail\Internal\SmtpServer;
use Kcms\Core\Mail\Internal\SmtpStep;
use Psr\Log\LoggerInterface;

/**
 * The transport of the installation: SMTP through PHPMailer (ADR 031).
 * It logs the server's explanation of a failure.
 */
final readonly class SmtpTransport implements Transport
{
    public function __construct(private LoggerInterface $logger) {}

    #[\NoDiscard]
    public function deliver(MailSettings $settings, OutgoingMail $mail): ?DeliverMailFailure
    {
        $failure = new PhpMailerTransport($this->logger)->send(
            new SmtpServer(
                $settings->host,
                $settings->port,
                match ($settings->encryption) {
                    MailEncryption::None => SmtpSecurity::Plain,
                    MailEncryption::StartTls => SmtpSecurity::StartTls,
                    MailEncryption::Tls => SmtpSecurity::Tls,
                },
                $settings->username,
                $settings->password,
            ),
            new SmtpMessage(
                $mail->senderAddress,
                $mail->senderName ?? '',
                $mail->recipient->address,
                $mail->recipient->name ?? '',
                $mail->subject,
                $mail->body,
                array_map(static fn (MailHeader $header): array => [$header->name, $header->value], $mail->headers),
            ),
        );

        return $failure instanceof SendSmtpFailure ? new DeliverMailFailure(self::step($failure->step), $failure->smtpCode) : null;
    }

    private static function step(SmtpStep $step): DeliveryStep
    {
        return match ($step) {
            SmtpStep::Connect => DeliveryStep::Connect,
            SmtpStep::Authenticate => DeliveryStep::Authenticate,
            SmtpStep::Sender => DeliveryStep::Sender,
            SmtpStep::Recipient => DeliveryStep::Recipient,
            SmtpStep::Message => DeliveryStep::Message,
            SmtpStep::Other => DeliveryStep::Other,
        };
    }
}
