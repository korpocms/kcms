<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Mail\Internal\PhpMailerTransport;
use Kcms\Core\Mail\Internal\SendSmtpFailure;
use Kcms\Core\Mail\Internal\SmtpBulkMessage;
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
            self::server($settings),
            new SmtpMessage(
                $mail->senderAddress,
                $mail->senderName ?? '',
                $mail->recipient->address,
                $mail->recipient->name ?? '',
                $mail->subject,
                $mail->body,
                self::headers($mail->headers),
                $mail->replyTo->address ?? '',
                $mail->replyTo->name ?? '',
            ),
        );

        return $failure instanceof SendSmtpFailure ? new DeliverMailFailure(self::step($failure->step), $failure->smtpCode) : null;
    }

    /**
     * @param int<1, max> $batchSize
     */
    #[\NoDiscard]
    public function deliverBulk(MailSettings $settings, OutgoingBulkMail $mail, int $batchSize): BulkDelivery
    {
        $recipients = array_map(static fn (Recipient $recipient): array => [$recipient->address, $recipient->name ?? ''], $mail->recipients);
        $delivery = new PhpMailerTransport($this->logger)->sendBulk(
            self::server($settings),
            new SmtpBulkMessage(
                $mail->senderAddress,
                $mail->senderName ?? '',
                $mail->replyTo->address,
                $mail->replyTo->name ?? '',
                array_chunk($recipients, $batchSize),
                $mail->subject,
                $mail->body,
                array_map(static fn (MailAttachment $attachment): array => [$attachment->name, $attachment->mediaType, $attachment->content], $mail->attachments),
                self::headers($mail->headers),
            ),
        );
        $failure = $delivery->failure;

        return new BulkDelivery($delivery->batchesDelivered, null === $failure ? null : new DeliverMailFailure(self::step($failure->step), $failure->smtpCode));
    }

    private static function server(MailSettings $settings): SmtpServer
    {
        return new SmtpServer(
            $settings->host,
            $settings->port,
            match ($settings->encryption) {
                MailEncryption::None => SmtpSecurity::Plain,
                MailEncryption::StartTls => SmtpSecurity::StartTls,
                MailEncryption::Tls => SmtpSecurity::Tls,
            },
            $settings->username,
            $settings->password,
        );
    }

    /**
     * @param list<MailHeader> $headers
     *
     * @return list<array{string, string}>
     */
    private static function headers(array $headers): array
    {
        return array_map(static fn (MailHeader $header): array => [$header->name, $header->value], $headers);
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
