<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Members\Domain\PublicApi\MemberName;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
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
    public function __construct(
        private MembersFacade $members,
        private Security $security,
    ) {}

    public function members(): array
    {
        $names = $this->security->delegate(RegistrationPermission::Manage, [MembersPermission::View], fn (): array => $this->members->memberNames());
        if ($names instanceof DelegateFailure) {
            // Transitional (ADR 037): App/Workflows is migrated in a later slice.
            throw AuthorizationFailed::fromDelegateFailure($names);
        }

        return array_values(array_map(
            static fn (MemberName $member): MemberChoice => new MemberChoice($member->id, $member->name),
            array_filter($names, static fn (MemberName $member): bool => !$member->hasAccount),
        ));
    }

    public function createMember(string $firstName, string $lastName, string $accountId): void
    {
        $delegated = $this->security->delegate(RegistrationPermission::Manage, [MembersPermission::Create], function () use ($firstName, $lastName, $accountId): void {
            try {
                $this->members->createMember($firstName, $lastName, $accountId);
            } catch (MembersFailed $failed) {
                throw new CreationRejected($failed->getMessage(), CreationProblem::Refused, $failed);
            }
        });
        if ($delegated instanceof DelegateFailure) {
            // Transitional (ADR 037): App/Workflows is migrated in a later slice.
            throw AuthorizationFailed::fromDelegateFailure($delegated);
        }
    }

    public function linkMember(string $memberId, string $accountId): void
    {
        $delegated = $this->security->delegate(RegistrationPermission::Manage, [MembersPermission::View, MembersPermission::Manage, AccessPermission::ViewUsers], function () use ($memberId, $accountId): void {
            try {
                // linkAccount() would move the member's link, so a member with an account is refused here.
                if (null !== $this->members->member($memberId)->accountId) {
                    throw new CreationRejected('The member has an account already.', CreationProblem::MemberHasAccount);
                }
                $this->members->linkAccount($memberId, $accountId);
            } catch (MembersFailed $failed) {
                throw new CreationRejected($failed->getMessage(), CreationProblem::Refused, $failed);
            }
        });
        if ($delegated instanceof DelegateFailure) {
            // Transitional (ADR 037): App/Workflows is migrated in a later slice.
            throw AuthorizationFailed::fromDelegateFailure($delegated);
        }
    }
}
