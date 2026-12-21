<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Registration\Domain\Extensions\AccountCreator;
use Kcms\Features\Registration\Domain\Extensions\CreationRejected;
use Kcms\Features\Registration\Domain\Extensions\MemberChoice;
use Kcms\Features\Registration\Domain\Extensions\Memberships;
use Kcms\Features\Registration\Domain\Model\RegistrationRequest;
use Kcms\Features\Registration\Domain\Model\RequestProblem;
use Kcms\Features\Registration\Domain\Model\RequestRejected;
use Kcms\Features\Registration\Domain\Ports\RequestRepository;
use Kcms\Features\Registration\Domain\Ports\Transaction;

/**
 * Registration requests: visitors submit them; whoever manages them
 * creates an account and a member from one, or archives it and may
 * restore it later.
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
        private Clock $clock,
    ) {}

    /**
     * Stores the request. A filled honeypot means a bot: the request is
     * dropped, but the caller cannot tell.
     *
     * @param string $birthday as Y-m-d
     *
     * @throws RequestRejected if the data is invalid
     */
    public function submit(string $email, string $firstName, string $lastName, string $birthday, string $honeypot): void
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
            throw new RequestRejected(RequestProblem::InvalidData);
        }
        if ('' !== $honeypot) {
            return;
        }

        $this->requests->add(new RegistrationRequest(Uuid::generate(), $email, $firstName, $lastName, $date, $now));
    }

    /**
     * @return list<RegistrationRequest> oldest first
     */
    public function pending(): array
    {
        return $this->requests->pending();
    }

    /**
     * @return list<RegistrationRequest> most recently archived first
     */
    public function archived(): array
    {
        return $this->requests->archived();
    }

    /**
     * Creates the account, then a new member or links an existing one,
     * and marks the request accepted, all or nothing.
     *
     * @param null|string $memberId the existing member to link, or null for a new member
     *
     * @throws RequestRejected  if the request is not pending
     * @throws CreationRejected if the account or the member is refused
     */
    public function create(string $id, ?string $memberId): RegistrationRequest
    {
        return $this->transaction->run(function () use ($id, $memberId): RegistrationRequest {
            $request = $this->pendingRequest($id);
            $accountId = $this->accounts->createAccount($request->email, $request->firstName.' '.$request->lastName);
            if (null === $memberId) {
                $this->members->createMember($request->firstName, $request->lastName, $accountId);
            } else {
                $this->members->linkMember($memberId, $accountId);
            }
            $this->requests->markAccepted($id, $this->clock->now());

            return $request;
        });
    }

    /**
     * @return list<MemberChoice>
     */
    public function memberChoices(): array
    {
        return $this->members->members();
    }

    /**
     * @throws RequestRejected if the request is not pending
     */
    public function archive(string $id): void
    {
        $this->pendingRequest($id);
        $this->requests->markArchived($id, $this->clock->now());
    }

    /**
     * Opens an archived request again, so it can be decided on.
     *
     * @throws RequestRejected if the request is not archived
     */
    public function restore(string $id): void
    {
        $this->requests->archivedById($id) ?? throw new RequestRejected(RequestProblem::UnknownRequest);
        $this->requests->markRestored($id);
    }

    private function pendingRequest(string $id): RegistrationRequest
    {
        return $this->requests->pendingById($id) ?? throw new RequestRejected(RequestProblem::UnknownRequest);
    }

    private static function isValidName(string $name): bool
    {
        return '' !== $name && mb_strlen($name, 'UTF-8') <= self::MAX_NAME_LENGTH;
    }
}
