<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Members\Domain\PublicApi\CreateMemberDenied;
use Kcms\Features\Members\Domain\PublicApi\CreateMemberFailure;
use Kcms\Features\Members\Domain\PublicApi\CreateMemberRefused;
use Kcms\Features\Members\Domain\PublicApi\LinkAccountDenied;
use Kcms\Features\Members\Domain\PublicApi\LinkAccountFailure;
use Kcms\Features\Members\Domain\PublicApi\LinkAccountRefused;
use Kcms\Features\Members\Domain\PublicApi\MemberDenied;
use Kcms\Features\Members\Domain\PublicApi\MemberFailure;
use Kcms\Features\Members\Domain\PublicApi\MemberName;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesDenied;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesFailure;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MemberRefused;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Registration\Domain\Extensions\CreationProblem;
use Kcms\Features\Registration\Domain\Extensions\CreationRejected;
use Kcms\Features\Registration\Domain\Extensions\MemberChoice;
use Kcms\Features\Registration\Domain\Extensions\Memberships;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationPermission;

/**
 * The member of a registration request in the Members feature. Handling
 * a request includes choosing among the members without an account,
 * creating a member, and linking an existing one to the new account, so
 * the caller who may handle requests is lent members.view,
 * members.create, and members.manage, and access.users.view to check the
 * new account when linking, for exactly these steps (ADR 027).
 */
final readonly class MembersRegistrationMemberships implements Memberships
{
    private const string UNKNOWN_MEMBER = 'No member has this ID.';

    private const string ACCOUNT_LINKED = 'The account is linked to another member.';

    public function __construct(
        private MembersFacade $members,
        private Security $security,
    ) {}

    public function members(): array
    {
        $names = $this->security->delegate(RegistrationPermission::Manage, [MembersPermission::View], fn (): array|MemberNamesFailure => $this->members->memberNames());
        if ($names instanceof DelegateFailure) {
            // Transitional (ADR 037): App/Workflows is migrated in a later slice.
            throw AuthorizationFailed::fromDelegateFailure($names);
        }
        if ($names instanceof MemberNamesFailure) {
            // Transitional (ADR 037): Registration is migrated in a later slice.
            throw match (true) {
                $names instanceof MemberNamesDenied => new AuthorizationFailed(MembersPermission::View->permissionName(), $names->principalIsAnonymous),
                $names instanceof MemberNamesUnavailable => new \RuntimeException(sprintf('Cannot list the members: %s.', $names->name)),
            };
        }

        return array_values(array_map(
            static fn (MemberName $member): MemberChoice => new MemberChoice($member->id, $member->name),
            array_filter($names, static fn (MemberName $member): bool => !$member->hasAccount),
        ));
    }

    public function createMember(string $firstName, string $lastName, string $accountId): void
    {
        $created = $this->security->delegate(
            RegistrationPermission::Manage,
            [MembersPermission::Create],
            fn (): CreateMemberFailure|string => $this->members->createMember($firstName, $lastName, $accountId),
        );
        if ($created instanceof DelegateFailure) {
            // Transitional (ADR 037): App/Workflows is migrated in a later slice.
            throw AuthorizationFailed::fromDelegateFailure($created);
        }
        if ($created instanceof CreateMemberFailure) {
            // Transitional (ADR 037): Registration is migrated in a later slice.
            throw match (true) {
                $created instanceof CreateMemberDenied => new AuthorizationFailed(MembersPermission::Create->permissionName(), $created->principalIsAnonymous),
                $created instanceof CreateMemberRefused => match ($created) {
                    CreateMemberRefused::UnknownMember => new CreationRejected(self::UNKNOWN_MEMBER),
                    CreateMemberRefused::AccountLinked => new CreationRejected(self::ACCOUNT_LINKED),
                    CreateMemberRefused::RandomnessFailed, CreateMemberRefused::DatabaseFailed => new \RuntimeException(sprintf('Cannot create the member: %s.', $created->name)),
                },
            };
        }
    }

    public function linkMember(string $memberId, string $accountId): void
    {
        $delegated = $this->security->delegate(RegistrationPermission::Manage, [MembersPermission::View, MembersPermission::Manage, AccessPermission::ViewUsers], function () use ($memberId, $accountId): void {
            $member = $this->members->member($memberId);
            if ($member instanceof MemberFailure) {
                // Transitional (ADR 037): Registration is migrated in a later slice.
                throw match (true) {
                    $member instanceof MemberDenied => new AuthorizationFailed(MembersPermission::View->permissionName(), $member->principalIsAnonymous),
                    $member instanceof MemberRefused => match ($member) {
                        MemberRefused::UnknownMember => new CreationRejected(self::UNKNOWN_MEMBER),
                        MemberRefused::DatabaseFailed => new \RuntimeException('Cannot read the member: DatabaseFailed.'),
                    },
                };
            }
            // linkAccount() would move the member's link, so a member with an account is refused here.
            if (null !== $member->accountId) {
                // Transitional (ADR 037): Registration is migrated in a later slice.
                throw new CreationRejected('The member has an account already.', CreationProblem::MemberHasAccount);
            }
            $linked = $this->members->linkAccount($memberId, $accountId);
            if ($linked instanceof LinkAccountFailure) {
                // Transitional (ADR 037): Registration is migrated in a later slice.
                throw match (true) {
                    $linked instanceof LinkAccountDenied => new AuthorizationFailed(MembersPermission::Manage->permissionName(), $linked->principalIsAnonymous),
                    $linked instanceof LinkAccountRefused => match ($linked) {
                        LinkAccountRefused::UnknownMember => new CreationRejected(self::UNKNOWN_MEMBER),
                        LinkAccountRefused::UnknownAccount => new CreationRejected('No account has this ID.'),
                        LinkAccountRefused::AccountLinked => new CreationRejected(self::ACCOUNT_LINKED),
                        LinkAccountRefused::AccountsUnavailable, LinkAccountRefused::DatabaseFailed => new \RuntimeException(sprintf('Cannot link the account: %s.', $linked->name)),
                    },
                };
            }
        });
        if ($delegated instanceof DelegateFailure) {
            // Transitional (ADR 037): App/Workflows is migrated in a later slice.
            throw AuthorizationFailed::fromDelegateFailure($delegated);
        }
    }
}
