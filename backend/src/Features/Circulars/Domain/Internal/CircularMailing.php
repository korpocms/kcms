<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Internal;

use Kcms\Features\Circulars\Domain\Extensions\AudienceListMembersFailure;
use Kcms\Features\Circulars\Domain\Extensions\AudienceListsFailure;
use Kcms\Features\Circulars\Domain\Extensions\AudienceMember;
use Kcms\Features\Circulars\Domain\Extensions\AudienceMembersFailure;
use Kcms\Features\Circulars\Domain\Extensions\AudienceStatus;
use Kcms\Features\Circulars\Domain\Extensions\AudienceStatusesFailure;
use Kcms\Features\Circulars\Domain\Extensions\CircularAudience;
use Kcms\Features\Circulars\Domain\Extensions\CircularAuthor;
use Kcms\Features\Circulars\Domain\Extensions\CircularSender;
use Kcms\Features\Circulars\Domain\Extensions\SenderFailure;
use Kcms\Features\Circulars\Domain\Model\Circular;
use Kcms\Features\Circulars\Domain\Model\Person;
use Kcms\Features\Circulars\Domain\Ports\CircularPostman;
use Kcms\Features\Circulars\Domain\Ports\DeliverFailure;
use Psr\Log\LoggerInterface;

/**
 * Writes circulars to members by status or on a Verteiler (PRD 010). A
 * member's address is the one of the profile, or the login address
 * without a usable one; members with neither are skipped. Replies go to
 * the writer's address, chosen the same way.
 */
final readonly class CircularMailing
{
    public const int MAX_SUBJECT_LENGTH = 200;

    public function __construct(
        private CircularPostman $postman,
        private CircularAudience $audience,
        private CircularSender $sender,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function overview(): Overview|OverviewFailure
    {
        $statuses = $this->audience->statuses();
        $members = $this->audience->members();
        $lists = $this->audience->lists();
        $author = $this->sender->sender();
        if ($statuses instanceof AudienceStatusesFailure || $members instanceof AudienceMembersFailure || $lists instanceof AudienceListsFailure || $author instanceof SenderFailure) {
            $this->logger->error('Circular overview unavailable', ['statuses' => self::failureOf($statuses), 'members' => self::failureOf($members), 'lists' => self::failureOf($lists), 'sender' => self::failureOf($author)]);

            return OverviewFailure::Failed;
        }
        $counts = [];
        foreach ($members as $member) {
            if (null !== $member->statusId) {
                $counts[$member->statusId] = ($counts[$member->statusId] ?? 0) + 1;
            }
        }

        return new Overview(
            array_map(static fn (AudienceStatus $status): StatusCount => new StatusCount($status, $counts[$status->id] ?? 0), $statuses),
            $lists,
            $author->name,
            $this->replyAddress($author),
            $this->postman->isAvailable(),
        );
    }

    /**
     * Sends the circular to the current members whose status is among
     * the status IDs, to those on the Verteiler, or, to send the rest
     * after a failed batch, to those among the member IDs. Exactly one of
     * the three is given.
     *
     * @param list<string>         $statusIds
     * @param list<string>         $memberIds
     * @param list<AttachmentFile> $files
     */
    #[\NoDiscard]
    public function send(string $subject, string $body, array $statusIds, ?string $listId, array $memberIds, array $files, int $maxTotalBytes): Dispatched|SendFailure
    {
        $kindsOfRecipients = ([] === $statusIds ? 0 : 1) + (null === $listId ? 0 : 1) + ([] === $memberIds ? 0 : 1);
        $subject = trim($subject);
        $visibleSubject = trim(preg_replace('/[\x00-\x1F\x7F]+/', '', $subject) ?? '');
        if ('' === $visibleSubject || mb_strlen($subject) > self::MAX_SUBJECT_LENGTH || '' === trim($body) || 1 !== $kindsOfRecipients) {
            return SendFailure::DraftInvalid;
        }
        $attachments = Attachments::check($files, $maxTotalBytes);
        if ($attachments instanceof CheckAttachmentsFailure) {
            return match ($attachments) {
                CheckAttachmentsFailure::TooMany => SendFailure::TooManyFiles,
                CheckAttachmentsFailure::TooLarge => SendFailure::FilesTooLarge,
                CheckAttachmentsFailure::Refused => SendFailure::FileRefused,
            };
        }
        if (!$this->postman->isAvailable()) {
            return SendFailure::MailNotConfigured;
        }
        $author = $this->sender->sender();
        if ($author instanceof SenderFailure) {
            return match ($author) {
                SenderFailure::NoUser => SendFailure::SenderAddressMissing,
                SenderFailure::Failed => SendFailure::Failed,
            };
        }
        $replyAddress = $this->replyAddress($author);
        if (null === $replyAddress) {
            return SendFailure::SenderAddressMissing;
        }
        if (null !== $listId) {
            $memberIds = $this->audience->listMemberIds($listId);
            if ($memberIds instanceof AudienceListMembersFailure) {
                if (AudienceListMembersFailure::UnknownList === $memberIds) {
                    return SendFailure::UnknownList;
                }
                $this->logger->error('Circular not sent', ['listMembers' => $memberIds->name]);

                return SendFailure::Failed;
            }
        }
        $members = $this->audience->members();
        if ($members instanceof AudienceMembersFailure) {
            $this->logger->error('Circular not sent', ['members' => $members->name]);

            return SendFailure::Failed;
        }

        $chosen = array_filter($members, static fn (AudienceMember $member): bool => [] !== $statusIds
            ? null !== $member->statusId && in_array($member->statusId, $statusIds, true)
            : in_array($member->id, $memberIds, true));
        $addresses = [];
        $people = [];
        $skipped = [];
        foreach ($chosen as $member) {
            $address = $this->addressOf($member->profileAddress, $member->loginAddress);
            if (null === $address) {
                $skipped[] = new Person($member->id, $member->name);

                continue;
            }
            // Two members with one address get the circular once.
            $key = mb_strtolower($address);
            $addresses[$key] ??= $address;
            $people[$key][] = new Person($member->id, $member->name);
        }
        if ([] === $addresses) {
            return SendFailure::NoRecipients;
        }

        $delivery = $this->postman->deliver(new Circular($author->name, $replyAddress, array_values($addresses), $subject, $body, $attachments));
        if ($delivery instanceof DeliverFailure) {
            return match ($delivery) {
                DeliverFailure::NotConfigured => SendFailure::MailNotConfigured,
                DeliverFailure::Failed => SendFailure::Failed,
            };
        }
        $reached = self::peopleOf($delivery->reached, $people);
        $notReached = self::peopleOf($delivery->notReached, $people);
        $this->logger->info('Circular sent', ['reached' => count($reached), 'notReached' => count($notReached), 'skipped' => count($skipped), 'attachments' => count($attachments)]);

        return new Dispatched(count($reached), $skipped, $notReached, $delivery->failedStage, $delivery->smtpCode);
    }

    private function replyAddress(CircularAuthor $author): ?string
    {
        return $this->addressOf($author->profileAddress, $author->loginAddress);
    }

    /**
     * The first address a mail can be sent to.
     */
    private function addressOf(?string $preferred, ?string $fallback): ?string
    {
        foreach ([$preferred, $fallback] as $address) {
            $address = null === $address ? '' : trim($address);
            if ('' !== $address && $this->postman->accepts($address)) {
                return $address;
            }
        }

        return null;
    }

    /**
     * Every member with one of the addresses.
     *
     * @param list<string>                $addresses
     * @param array<string, list<Person>> $people    by lower-case address
     *
     * @return list<Person>
     */
    private static function peopleOf(array $addresses, array $people): array
    {
        $found = [];
        foreach (array_unique(array_map(mb_strtolower(...), $addresses)) as $key) {
            array_push($found, ...$people[$key] ?? []);
        }

        return $found;
    }

    private static function failureOf(mixed $result): ?string
    {
        return $result instanceof \UnitEnum ? $result->name : null;
    }
}
