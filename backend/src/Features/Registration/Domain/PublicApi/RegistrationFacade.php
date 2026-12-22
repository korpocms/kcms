<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Registration\Domain\Extensions\AccountCreator;
use Kcms\Features\Registration\Domain\Extensions\MemberChoice;
use Kcms\Features\Registration\Domain\Extensions\MembersDenied;
use Kcms\Features\Registration\Domain\Extensions\MembersFailure;
use Kcms\Features\Registration\Domain\Extensions\Memberships;
use Kcms\Features\Registration\Domain\Extensions\MembersUnavailable;
use Kcms\Features\Registration\Domain\Internal\ArchivedFailure;
use Kcms\Features\Registration\Domain\Internal\ArchiveFailure as ServiceArchiveFailure;
use Kcms\Features\Registration\Domain\Internal\Assembly\RegistrationAssembly;
use Kcms\Features\Registration\Domain\Internal\CreateDenied as ServiceCreateDenied;
use Kcms\Features\Registration\Domain\Internal\CreateFailure as ServiceCreateFailure;
use Kcms\Features\Registration\Domain\Internal\CreateRefused as ServiceCreateRefused;
use Kcms\Features\Registration\Domain\Internal\PendingFailure;
use Kcms\Features\Registration\Domain\Internal\RestoreFailure as ServiceRestoreFailure;
use Kcms\Features\Registration\Domain\Internal\SubmitFailure as ServiceSubmitFailure;
use Kcms\Features\Registration\Domain\Model\RegistrationRequest;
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
     */
    #[\NoDiscard]
    public function submit(string $email, string $firstName, string $lastName, string $birthday, string $honeypot): ?SubmitFailure
    {
        $denied = $this->security->require(RegistrationPermission::Submit);
        if (null !== $denied) {
            return new SubmitDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->requests()->submit($email, $firstName, $lastName, $birthday, $honeypot);

        return match ($refused) {
            null => null,
            ServiceSubmitFailure::InvalidData => SubmitRefused::InvalidData,
            ServiceSubmitFailure::RandomnessFailed => SubmitRefused::RandomnessFailed,
            ServiceSubmitFailure::DatabaseFailed => SubmitRefused::DatabaseFailed,
        };
    }

    /**
     * The open requests, oldest first, or the archived ones, most recently
     * archived first.
     *
     * @return list<RequestEntry>|RequestsFailure
     */
    #[\NoDiscard]
    public function requests(bool $archived = false): array|RequestsFailure
    {
        $denied = $this->security->require(RegistrationPermission::Manage);
        if (null !== $denied) {
            return new RequestsDenied($denied->principalIsAnonymous);
        }
        $service = $this->assembly()->requests();
        $requests = $archived ? $service->archived() : $service->pending();
        if ($requests instanceof ArchivedFailure || $requests instanceof PendingFailure) {
            return RequestsUnavailable::DatabaseFailed;
        }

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
            $requests,
        );
    }

    /**
     * Creates an account without a password from the request and either a
     * new member or a link to an existing one, all or nothing.
     *
     * @param null|string $memberId the existing member to link, or null for a new member
     */
    #[\NoDiscard]
    public function create(string $id, ?string $memberId): ?CreateFailure
    {
        $denied = $this->security->require(RegistrationPermission::Manage);
        if (null !== $denied) {
            return new CreateDenied($denied->principalIsAnonymous);
        }
        $created = $this->assembly()->requests()->create($id, $memberId);
        if ($created instanceof ServiceCreateFailure) {
            return match (true) {
                $created instanceof ServiceCreateDenied => new CreateDenied($created->principalIsAnonymous),
                $created instanceof ServiceCreateRefused => match ($created) {
                    ServiceCreateRefused::UnknownRequest => CreateRefused::UnknownRequest,
                    ServiceCreateRefused::InvalidAccountData => CreateRefused::InvalidAccountData,
                    ServiceCreateRefused::EmailTaken => CreateRefused::EmailTaken,
                    ServiceCreateRefused::UnknownMember => CreateRefused::UnknownMember,
                    ServiceCreateRefused::MemberHasAccount => CreateRefused::MemberHasAccount,
                    ServiceCreateRefused::UnknownAccount => CreateRefused::UnknownAccount,
                    ServiceCreateRefused::AccountLinked => CreateRefused::AccountLinked,
                    ServiceCreateRefused::AccountsUnavailable => CreateRefused::AccountsUnavailable,
                    ServiceCreateRefused::MembersUnavailable => CreateRefused::MembersUnavailable,
                    ServiceCreateRefused::DatabaseFailed => CreateRefused::DatabaseFailed,
                },
            };
        }
        $this->logger->info('Account created from registration request', ['request' => $id, 'member' => $memberId ?? 'new']);

        return null;
    }

    /**
     * The members a new account can be linked to instead of creating one.
     *
     * @return list<MemberOption>|MemberChoicesFailure
     */
    #[\NoDiscard]
    public function memberChoices(): array|MemberChoicesFailure
    {
        $denied = $this->security->require(RegistrationPermission::Manage);
        if (null !== $denied) {
            return new MemberChoicesDenied($denied->principalIsAnonymous);
        }
        $members = $this->members->members();
        if ($members instanceof MembersFailure) {
            return match (true) {
                $members instanceof MembersDenied => new MemberChoicesDenied($members->principalIsAnonymous),
                $members instanceof MembersUnavailable => match ($members) {
                    MembersUnavailable::Failed => MemberChoicesUnavailable::MembersUnavailable,
                },
            };
        }

        return array_map(
            static fn (MemberChoice $choice): MemberOption => new MemberOption($choice->id, $choice->name),
            $members,
        );
    }

    /**
     * Puts the request aside without creating anything.
     */
    #[\NoDiscard]
    public function archive(string $id): ?ArchiveFailure
    {
        $denied = $this->security->require(RegistrationPermission::Manage);
        if (null !== $denied) {
            return new ArchiveDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->requests()->archive($id);
        if (null !== $refused) {
            return match ($refused) {
                ServiceArchiveFailure::UnknownRequest => ArchiveRefused::UnknownRequest,
                ServiceArchiveFailure::DatabaseFailed => ArchiveRefused::DatabaseFailed,
            };
        }
        $this->logger->info('Registration request archived', ['request' => $id]);

        return null;
    }

    /**
     * Opens an archived request again, so it can be decided on.
     */
    #[\NoDiscard]
    public function restore(string $id): ?RestoreFailure
    {
        $denied = $this->security->require(RegistrationPermission::Manage);
        if (null !== $denied) {
            return new RestoreDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->requests()->restore($id);
        if (null !== $refused) {
            return match ($refused) {
                ServiceRestoreFailure::UnknownRequest => RestoreRefused::UnknownRequest,
                ServiceRestoreFailure::DatabaseFailed => RestoreRefused::DatabaseFailed,
            };
        }
        $this->logger->info('Registration request restored', ['request' => $id]);

        return null;
    }

    private function assembly(): RegistrationAssembly
    {
        return $this->assembly ??= new RegistrationAssembly($this->persistence, $this->clock, $this->logger, $this->accounts, $this->members);
    }
}
