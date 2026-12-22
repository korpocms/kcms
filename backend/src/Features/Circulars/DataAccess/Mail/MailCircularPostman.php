<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\DataAccess\Mail;

use Kcms\Core\Mail\PublicApi\BulkMail;
use Kcms\Core\Mail\PublicApi\BulkMailNotSent;
use Kcms\Core\Mail\PublicApi\DeliveryStep;
use Kcms\Core\Mail\PublicApi\MailAttachment;
use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Core\Mail\PublicApi\ParseRecipientFailure;
use Kcms\Core\Mail\PublicApi\Recipient;
use Kcms\Features\Circulars\Domain\Model\Attachment;
use Kcms\Features\Circulars\Domain\Model\Circular;
use Kcms\Features\Circulars\Domain\Model\Delivery;
use Kcms\Features\Circulars\Domain\Model\DeliveryStage;
use Kcms\Features\Circulars\Domain\Ports\CircularPostman;
use Kcms\Features\Circulars\Domain\Ports\DeliverFailure;
use Psr\Log\LoggerInterface;

/**
 * Sends circulars as bulk mail of core Mail (ADR 031): exactly as
 * written, in BCC batches, under the writer's name with the writer's
 * Reply-To. Without a mailer, which needs a database, mail is not
 * configured.
 */
final readonly class MailCircularPostman implements CircularPostman
{
    private const string FEATURE = 'circulars';

    public function __construct(
        private ?Mailer $mailer,
        private LoggerInterface $logger,
    ) {}

    public function isAvailable(): bool
    {
        return null !== $this->mailer && $this->mailer->isConfigured();
    }

    public function accepts(string $address): bool
    {
        return Recipient::parse($address) instanceof Recipient;
    }

    #[\NoDiscard]
    public function deliver(Circular $circular): DeliverFailure|Delivery
    {
        if (null === $this->mailer) {
            return DeliverFailure::NotConfigured;
        }
        $replyTo = Recipient::parse($circular->replyAddress, $circular->authorName);
        if ($replyTo instanceof ParseRecipientFailure) {
            // A name with control characters: the address alone still reaches the writer.
            $replyTo = Recipient::parse($circular->replyAddress);
        }
        if ($replyTo instanceof ParseRecipientFailure) {
            $this->logger->error('Circular not sent', ['failure' => $replyTo]);

            return DeliverFailure::Failed;
        }
        $recipients = [];
        foreach ($circular->addresses as $address) {
            $recipient = Recipient::parse($address);
            if ($recipient instanceof Recipient) {
                $recipients[] = $recipient;
            }
        }

        $report = $this->mailer->sendBulk(new BulkMail(
            $circular->authorName,
            $replyTo,
            $recipients,
            $circular->subject,
            $circular->body,
            array_map(static fn (Attachment $attachment): MailAttachment => new MailAttachment($attachment->name, $attachment->mediaType, $attachment->content), $circular->attachments),
            self::FEATURE,
        ));
        if ($report instanceof BulkMailNotSent) {
            return match ($report) {
                BulkMailNotSent::NotConfigured => DeliverFailure::NotConfigured,
                BulkMailNotSent::SettingsUnreadable => DeliverFailure::Failed,
            };
        }

        return new Delivery(
            array_map(static fn (Recipient $recipient): string => $recipient->address, $report->reached),
            array_map(static fn (Recipient $recipient): string => $recipient->address, $report->notReached),
            null === $report->failure ? null : match ($report->failure->step) {
                DeliveryStep::Connect => DeliveryStage::Connect,
                DeliveryStep::Authenticate => DeliveryStage::Authenticate,
                DeliveryStep::Sender => DeliveryStage::Sender,
                DeliveryStep::Recipient => DeliveryStage::Recipient,
                DeliveryStep::Message => DeliveryStage::Message,
                DeliveryStep::Other => DeliveryStage::Other,
            },
            $report->failure?->smtpCode,
        );
    }
}
