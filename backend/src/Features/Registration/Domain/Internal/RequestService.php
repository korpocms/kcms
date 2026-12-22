<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Registration\Domain\Extensions\AccountCreator;
use Kcms\Features\Registration\Domain\Extensions\CreateAccountDenied;
use Kcms\Features\Registration\Domain\Extensions\CreateAccountFailure;
use Kcms\Features\Registration\Domain\Extensions\CreateAccountRefused;
use Kcms\Features\Registration\Domain\Extensions\CreateMemberDenied;
use Kcms\Features\Registration\Domain\Extensions\CreateMemberFailure;
use Kcms\Features\Registration\Domain\Extensions\CreateMemberRefused;
use Kcms\Features\Registration\Domain\Extensions\Invitations;
use Kcms\Features\Registration\Domain\Extensions\InviteFailure;
use Kcms\Features\Registration\Domain\Extensions\LinkMemberDenied;
use Kcms\Features\Registration\Domain\Extensions\LinkMemberFailure;
use Kcms\Features\Registration\Domain\Extensions\LinkMemberRefused;
use Kcms\Features\Registration\Domain\Extensions\Memberships;
use Kcms\Features\Registration\Domain\Model\RegistrationRequest;
use Kcms\Features\Registration\Domain\Ports\AddRequestFailure;
use Kcms\Features\Registration\Domain\Ports\ArchivedRequestsFailure;
use Kcms\Features\Registration\Domain\Ports\BeginTransactionFailure;
use Kcms\Features\Registration\Domain\Ports\CommitTransactionFailure;
use Kcms\Features\Registration\Domain\Ports\FindArchivedRequestFailure;
use Kcms\Features\Registration\Domain\Ports\FindPendingRequestFailure;
use Kcms\Features\Registration\Domain\Ports\MarkAcceptedFailure;
use Kcms\Features\Registration\Domain\Ports\MarkArchivedFailure;
use Kcms\Features\Registration\Domain\Ports\MarkRestoredFailure;
use Kcms\Features\Registration\Domain\Ports\PendingRequestsFailure;
use Kcms\Features\Registration\Domain\Ports\RequestRepository;
use Kcms\Features\Registration\Domain\Ports\Transaction;

/**
 * Registration requests: visitors submit them; whoever manages them
 * creates an account and a member from one, which is then invited, or
 * archives it and may restore it later.
 */
final readonly class RequestService
{
    /** First and last name together fit the 100 characters of a display name. */
    public const int MAX_NAME_LENGTH = 49;

    private const int MAX_EMAIL_LENGTH = 254;

    private const string OLDEST_BIRTHDAY = '1900-01-01';

    public function __construct(
        private RequestRepository $requests,
        private Transaction $transaction,
        private AccountCreator $accounts,
        private Memberships $members,
        private Invitations $invitations,
        private Clock $clock,
    ) {}

    /**
     * Stores the request. A filled honeypot means a bot: the request is
     * dropped, but the caller cannot tell.
     *
     * @param string $birthday as Y-m-d
     */
    #[\NoDiscard]
    public function submit(string $email, string $firstName, string $lastName, string $birthday, string $honeypot): ?SubmitFailure
    {
        $email = mb_strtolower(trim($email), 'UTF-8');
        $firstName = trim($firstName);
        $lastName = trim($lastName);
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $birthday, new \DateTimeZone('UTC'));
        $now = $this->clock->now();
        if (strlen($email) > self::MAX_EMAIL_LENGTH
            || false === filter_var($email, FILTER_VALIDATE_EMAIL, FILTER_FLAG_EMAIL_UNICODE)
            || !self::isValidName($firstName)
            || !self::isValidName($lastName)
            || false === $date
            || $date->format('Y-m-d') !== $birthday
            || $birthday < self::OLDEST_BIRTHDAY
            || $date > $now) {
            return SubmitFailure::InvalidData;
        }
        if ('' !== $honeypot) {
            return null;
        }
        $id = Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return SubmitFailure::RandomnessFailed;
        }

        return $this->requests->add(new RegistrationRequest($id, $email, $firstName, $lastName, $date, $now)) instanceof AddRequestFailure
            ? SubmitFailure::DatabaseFailed
            : null;
    }

    /**
     * @return list<RegistrationRequest>|PendingFailure oldest first
     */
    #[\NoDiscard]
    public function pending(): array|PendingFailure
    {
        $requests = $this->requests->pending();

        return $requests instanceof PendingRequestsFailure ? PendingFailure::DatabaseFailed : $requests;
    }

    /**
     * @return ArchivedFailure|list<RegistrationRequest> most recently archived first
     */
    #[\NoDiscard]
    public function archived(): ArchivedFailure|array
    {
        $requests = $this->requests->archived();

        return $requests instanceof ArchivedRequestsFailure ? ArchivedFailure::DatabaseFailed : $requests;
    }

    /**
     * Creates the account, then a new member or links an existing one,
     * and marks the request accepted, all or nothing. Once that is
     * committed, the account is invited; an invitation that fails never
     * undoes the acceptance.
     *
     * @param null|string $memberId the existing member to link, or null for a new member
     * @param null|string $statusId the first status of a new member; ignored when linking
     * @param null|string $since    the day that status takes effect, YYYY-MM-DD
     */
    #[\NoDiscard]
    public function create(string $id, ?string $memberId, ?string $statusId = null, ?string $since = null): Acceptance|CreateFailure
    {
        if (null === $memberId && (null === $statusId || null === $since)) {
            return CreateRefused::StatusRequired;
        }
        if ($this->transaction->begin() instanceof BeginTransactionFailure) {
            return CreateRefused::DatabaseFailed;
        }
        $committed = false;

        try {
            $accountId = $this->createInTransaction($id, $memberId, $statusId ?? '', $since ?? '');
            if ($accountId instanceof CreateFailure) {
                return $accountId;
            }
            if ($this->transaction->commit() instanceof CommitTransactionFailure) {
                return CreateRefused::DatabaseFailed;
            }
            $committed = true;
        } finally {
            if (!$committed) {
                $this->transaction->rollBack();
            }
        }
        $invitation = $this->invitations->invite($accountId);

        return new Acceptance($accountId, $invitation instanceof InviteFailure ? null : $invitation);
    }

    #[\NoDiscard]
    public function archive(string $id): ?ArchiveFailure
    {
        $request = $this->requests->pendingById($id);
        if ($request instanceof FindPendingRequestFailure) {
            return match ($request) {
                FindPendingRequestFailure::NotFound => ArchiveFailure::UnknownRequest,
                FindPendingRequestFailure::DatabaseFailed => ArchiveFailure::DatabaseFailed,
            };
        }

        return $this->requests->markArchived($id, $this->clock->now()) instanceof MarkArchivedFailure ? ArchiveFailure::DatabaseFailed : null;
    }

    /**
     * Opens an archived request again, so it can be decided on.
     */
    #[\NoDiscard]
    public function restore(string $id): ?RestoreFailure
    {
        $request = $this->requests->archivedById($id);
        if ($request instanceof FindArchivedRequestFailure) {
            return match ($request) {
                FindArchivedRequestFailure::NotFound => RestoreFailure::UnknownRequest,
                FindArchivedRequestFailure::DatabaseFailed => RestoreFailure::DatabaseFailed,
            };
        }

        return $this->requests->markRestored($id) instanceof MarkRestoredFailure ? RestoreFailure::DatabaseFailed : null;
    }

    /**
     * The steps of create(), which commits or rolls back what they wrote.
     *
     * @return CreateFailure|string the ID of the new account
     */
    #[\NoDiscard]
    private function createInTransaction(string $id, ?string $memberId, string $statusId, string $since): CreateFailure|string
    {
        $request = $this->requests->pendingById($id);
        if ($request instanceof FindPendingRequestFailure) {
            return match ($request) {
                FindPendingRequestFailure::NotFound => CreateRefused::UnknownRequest,
                FindPendingRequestFailure::DatabaseFailed => CreateRefused::DatabaseFailed,
            };
        }
        $accountId = $this->accounts->createAccount($request->email, $request->firstName.' '.$request->lastName);
        if ($accountId instanceof CreateAccountFailure) {
            return match (true) {
                $accountId instanceof CreateAccountDenied => new CreateDenied($accountId->principalIsAnonymous),
                $accountId instanceof CreateAccountRefused => match ($accountId) {
                    CreateAccountRefused::InvalidData => CreateRefused::InvalidAccountData,
                    CreateAccountRefused::EmailTaken => CreateRefused::EmailTaken,
                    CreateAccountRefused::Failed => CreateRefused::AccountsUnavailable,
                },
            };
        }
        if (null === $memberId) {
            $created = $this->members->createMember($request->firstName, $request->lastName, $statusId, $since, $accountId);
            if (null !== $created) {
                return self::fromCreateMember($created);
            }
        } else {
            $linked = $this->members->linkMember($memberId, $accountId);
            if (null !== $linked) {
                return self::fromLinkMember($linked);
            }
        }

        return $this->requests->markAccepted($id, $this->clock->now()) instanceof MarkAcceptedFailure ? CreateRefused::DatabaseFailed : $accountId;
    }

    #[\NoDiscard]
    private static function fromCreateMember(CreateMemberFailure $failure): CreateFailure
    {
        return match (true) {
            $failure instanceof CreateMemberDenied => new CreateDenied($failure->principalIsAnonymous),
            $failure instanceof CreateMemberRefused => match ($failure) {
                CreateMemberRefused::UnknownMember => CreateRefused::UnknownMember,
                CreateMemberRefused::AccountLinked => CreateRefused::AccountLinked,
                CreateMemberRefused::UnknownStatus => CreateRefused::UnknownStatus,
                CreateMemberRefused::Failed => CreateRefused::MembersUnavailable,
            },
        };
    }

    #[\NoDiscard]
    private static function fromLinkMember(LinkMemberFailure $failure): CreateFailure
    {
        return match (true) {
            $failure instanceof LinkMemberDenied => new CreateDenied($failure->principalIsAnonymous),
            $failure instanceof LinkMemberRefused => match ($failure) {
                LinkMemberRefused::UnknownMember => CreateRefused::UnknownMember,
                LinkMemberRefused::MemberHasAccount => CreateRefused::MemberHasAccount,
                LinkMemberRefused::UnknownAccount => CreateRefused::UnknownAccount,
                LinkMemberRefused::AccountLinked => CreateRefused::AccountLinked,
                LinkMemberRefused::Failed => CreateRefused::MembersUnavailable,
            },
        };
    }

    private static function isValidName(string $name): bool
    {
        return '' !== $name && mb_strlen($name, 'UTF-8') <= self::MAX_NAME_LENGTH;
    }
}
