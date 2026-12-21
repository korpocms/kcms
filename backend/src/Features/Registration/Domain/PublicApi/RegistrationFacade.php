<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Registration\Domain\Extensions\AccountCreator;
use Kcms\Features\Registration\Domain\Extensions\CreationProblem;
use Kcms\Features\Registration\Domain\Extensions\CreationRejected;
use Kcms\Features\Registration\Domain\Extensions\MemberChoice;
use Kcms\Features\Registration\Domain\Extensions\Memberships;
use Kcms\Features\Registration\Domain\Internal\Assembly\RegistrationAssembly;
use Kcms\Features\Registration\Domain\Model\RegistrationRequest;
use Kcms\Features\Registration\Domain\Model\RequestProblem;
use Kcms\Features\Registration\Domain\Model\RequestRejected;
use Psr\Log\LoggerInterface;

/**
 * Registration requests from the login page. Creating an account and a
 * member from a request goes through AccountCreator and Memberships,
 * whose features check their own permissions: the caller needs
 * registration.requests.manage, the permission to create accounts, and
 * the permission to create a member or to change the existing one.
 */
final class RegistrationFacade
{
    private ?RegistrationAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly AccountCreator $accounts,
        private readonly Memberships $members,
    ) {}

    /**
     * Stores a request. A filled honeypot drops it silently.
     *
     * @param string $birthday as Y-m-d
     *
     * @throws RegistrationRejected if the data is invalid
     */
    public function submit(string $email, string $firstName, string $lastName, string $birthday, string $honeypot): void
    {
        // Transitional (ADR 037): Registration is migrated in a later slice.
        AuthorizationFailed::throwIf($this->security->require(RegistrationPermission::Submit));
        $this->attempt(fn () => $this->assembly()->requests()->submit($email, $firstName, $lastName, $birthday, $honeypot));
    }

    /**
     * The open requests, oldest first, or the archived ones, most recently
     * archived first.
     *
     * @return list<RequestEntry>
     */
    public function requests(bool $archived = false): array
    {
        // Transitional (ADR 037): Registration is migrated in a later slice.
        AuthorizationFailed::throwIf($this->security->require(RegistrationPermission::Manage));
        $requests = $this->assembly()->requests();

        return array_map(
            static fn (RegistrationRequest $request): RequestEntry => new RequestEntry(
                $request->id,
                $request->email,
                $request->firstName,
                $request->lastName,
                $request->birthday->format('Y-m-d'),
                $request->createdAt->format(\DateTimeInterface::ATOM),
                $request->archivedAt?->format(\DateTimeInterface::ATOM),
            ),
            $archived ? $requests->archived() : $requests->pending(),
        );
    }

    /**
     * Creates an account without a password from the request and either a
     * new member or a link to an existing one, all or nothing.
     *
     * @param null|string $memberId the existing member to link, or null for a new member
     *
     * @throws RegistrationRejected if the request is not pending or the account or the member is refused
     */
    public function create(string $id, ?string $memberId): void
    {
        // Transitional (ADR 037): Registration is migrated in a later slice.
        AuthorizationFailed::throwIf($this->security->require(RegistrationPermission::Manage));
        $this->attempt(fn () => $this->assembly()->requests()->create($id, $memberId));
        $this->logger->info('Account created from registration request', ['request' => $id, 'member' => $memberId ?? 'new']);
    }

    /**
     * The members a new account can be linked to instead of creating one.
     *
     * @return list<MemberOption>
     */
    public function memberChoices(): array
    {
        // Transitional (ADR 037): Registration is migrated in a later slice.
        AuthorizationFailed::throwIf($this->security->require(RegistrationPermission::Manage));

        return array_map(
            static fn (MemberChoice $choice): MemberOption => new MemberOption($choice->id, $choice->name),
            $this->assembly()->requests()->memberChoices(),
        );
    }

    /**
     * Puts the request aside without creating anything.
     *
     * @throws RegistrationRejected if the request is not pending
     */
    public function archive(string $id): void
    {
        // Transitional (ADR 037): Registration is migrated in a later slice.
        AuthorizationFailed::throwIf($this->security->require(RegistrationPermission::Manage));
        $this->attempt(fn () => $this->assembly()->requests()->archive($id));
        $this->logger->info('Registration request archived', ['request' => $id]);
    }

    /**
     * Opens an archived request again, so it can be decided on.
     *
     * @throws RegistrationRejected if the request is not archived
     */
    public function restore(string $id): void
    {
        // Transitional (ADR 037): Registration is migrated in a later slice.
        AuthorizationFailed::throwIf($this->security->require(RegistrationPermission::Manage));
        $this->attempt(fn () => $this->assembly()->requests()->restore($id));
        $this->logger->info('Registration request restored', ['request' => $id]);
    }

    /**
     * @param \Closure(): mixed $work
     *
     * @throws RegistrationRejected
     */
    private function attempt(\Closure $work): void
    {
        try {
            $work();
        } catch (RequestRejected $rejected) {
            throw new RegistrationRejected(match ($rejected->problem) {
                RequestProblem::InvalidData => RegistrationProblem::InvalidData,
                RequestProblem::UnknownRequest => RegistrationProblem::UnknownRequest,
            }, $rejected);
        } catch (CreationRejected $rejected) {
            throw new RegistrationRejected(match ($rejected->problem) {
                CreationProblem::EmailTaken => RegistrationProblem::EmailTaken,
                CreationProblem::MemberHasAccount => RegistrationProblem::MemberHasAccount,
                CreationProblem::Refused => RegistrationProblem::CreationRefused,
            }, $rejected);
        }
    }

    private function assembly(): RegistrationAssembly
    {
        return $this->assembly ??= new RegistrationAssembly($this->persistence, $this->clock, $this->accounts, $this->members);
    }
}
