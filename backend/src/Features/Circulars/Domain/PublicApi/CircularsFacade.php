<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\PublicApi;

use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Circulars\Domain\Extensions\AudienceList;
use Kcms\Features\Circulars\Domain\Extensions\CircularAudience;
use Kcms\Features\Circulars\Domain\Extensions\CircularSender;
use Kcms\Features\Circulars\Domain\Internal\Assembly\CircularsAssembly;
use Kcms\Features\Circulars\Domain\Internal\AttachmentFile;
use Kcms\Features\Circulars\Domain\Internal\Attachments;
use Kcms\Features\Circulars\Domain\Internal\OverviewFailure;
use Kcms\Features\Circulars\Domain\Internal\SendFailure;
use Kcms\Features\Circulars\Domain\Internal\StatusCount;
use Kcms\Features\Circulars\Domain\Model\DeliveryStage;
use Kcms\Features\Circulars\Domain\Model\Person;
use Psr\Log\LoggerInterface;

/**
 * Circulars to members by status or to a Verteiler (PRD 010). Both methods need
 * circulars.send; members and the writer come from CircularAudience and
 * CircularSender, which lend what reading them needs.
 */
final class CircularsFacade
{
    public const int MAX_FILES = Attachments::MAX_FILES;

    private ?CircularsAssembly $assembly = null;

    /**
     * @param null|Mailer $mailer      null while there is no database for its send log
     * @param int         $uploadLimit the largest upload PHP accepts on this host, in bytes
     */
    public function __construct(
        private readonly Security $security,
        private readonly CircularAudience $audience,
        private readonly CircularSender $sender,
        private readonly ?Mailer $mailer,
        private readonly LoggerInterface $logger,
        private readonly int $uploadLimit,
    ) {}

    /**
     * The statuses and the Verteiler with their numbers of members, how
     * the mail will appear, whether it can be sent, and the limits of the
     * attachments.
     */
    #[\NoDiscard]
    public function compose(): CircularComposition|ComposeFailure
    {
        $denied = $this->security->require(CircularsPermission::Send);
        if (null !== $denied) {
            return new ComposeDenied($denied->principalIsAnonymous);
        }
        $overview = $this->assembly()->mailing()->overview();
        if ($overview instanceof OverviewFailure) {
            return ComposeUnavailable::Failed;
        }

        return new CircularComposition(
            array_map(static fn (StatusCount $count): CircularStatus => new CircularStatus($count->status->id, $count->status->name, $count->members), $overview->statuses),
            array_map(static fn (AudienceList $list): CircularList => new CircularList($list->id, $list->name, $list->description, $list->memberCount), $overview->lists),
            $overview->authorName,
            $overview->replyAddress,
            $overview->mailConfigured,
            self::MAX_FILES,
            $this->maxTotalBytes(),
        );
    }

    /**
     * Sends the circular in BCC batches until one fails.
     */
    #[\NoDiscard]
    public function send(CircularDraft $draft): CircularSent|SendCircularFailure
    {
        $denied = $this->security->require(CircularsPermission::Send);
        if (null !== $denied) {
            return new SendCircularDenied($denied->principalIsAnonymous);
        }
        $sent = $this->assembly()->mailing()->send(
            $draft->subject,
            $draft->body,
            $draft->statusIds,
            $draft->listId,
            $draft->memberIds,
            array_map(static fn (CircularFile $file): AttachmentFile => new AttachmentFile($file->name, $file->content), $draft->files),
            $this->maxTotalBytes(),
        );
        if ($sent instanceof SendFailure) {
            return match ($sent) {
                SendFailure::DraftInvalid => SendCircularRefused::DraftInvalid,
                SendFailure::MailNotConfigured => SendCircularRefused::MailNotConfigured,
                SendFailure::NoRecipients => SendCircularRefused::NoRecipients,
                SendFailure::TooManyFiles => SendCircularRefused::TooManyFiles,
                SendFailure::FilesTooLarge => SendCircularRefused::FilesTooLarge,
                SendFailure::FileRefused => SendCircularRefused::FileRefused,
                SendFailure::SenderAddressMissing => SendCircularRefused::SenderAddressMissing,
                SendFailure::UnknownList => SendCircularRefused::UnknownList,
                SendFailure::Failed => SendCircularRefused::Unavailable,
            };
        }
        $person = static fn (Person $person): CircularPerson => new CircularPerson($person->id, $person->name);

        return new CircularSent(
            $sent->reachedCount,
            array_map($person, $sent->skipped),
            array_map($person, $sent->notReached),
            null === $sent->failedStage ? null : new CircularDeliveryProblem(match ($sent->failedStage) {
                DeliveryStage::Connect => CircularDeliveryStep::Connect,
                DeliveryStage::Authenticate => CircularDeliveryStep::Authenticate,
                DeliveryStage::Sender => CircularDeliveryStep::Sender,
                DeliveryStage::Recipient => CircularDeliveryStep::Recipient,
                DeliveryStage::Message => CircularDeliveryStep::Message,
                DeliveryStage::Other => CircularDeliveryStep::Other,
            }, $sent->smtpCode),
        );
    }

    /**
     * 10 MB, or less where PHP accepts less (PRD 010).
     */
    private function maxTotalBytes(): int
    {
        return min(Attachments::MAX_TOTAL_BYTES, $this->uploadLimit);
    }

    private function assembly(): CircularsAssembly
    {
        return $this->assembly ??= new CircularsAssembly($this->mailer, $this->audience, $this->sender, $this->logger);
    }
}
