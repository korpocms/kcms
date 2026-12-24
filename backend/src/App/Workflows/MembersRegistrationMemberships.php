<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Members\Domain\PublicApi\CreateMemberDenied as MembersCreateMemberDenied;
use Kcms\Features\Members\Domain\PublicApi\CreateMemberFailure as MembersCreateMemberFailure;
use Kcms\Features\Members\Domain\PublicApi\CreateMemberRefused as MembersCreateMemberRefused;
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
use Kcms\Features\Members\Domain\PublicApi\StatusesDenied as MembersStatusesDenied;
use Kcms\Features\Members\Domain\PublicApi\StatusesFailure as MembersStatusesFailure;
use Kcms\Features\Members\Domain\PublicApi\StatusesUnavailable as MembersStatusesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\StatusView;
use Kcms\Features\Registration\Domain\Extensions\CreateMemberDenied;
use Kcms\Features\Registration\Domain\Extensions\CreateMemberFailure;
use Kcms\Features\Registration\Domain\Extensions\CreateMemberRefused;
use Kcms\Features\Registration\Domain\Extensions\LinkMemberDenied;
use Kcms\Features\Registration\Domain\Extensions\LinkMemberFailure;
use Kcms\Features\Registration\Domain\Extensions\LinkMemberRefused;
use Kcms\Features\Registration\Domain\Extensions\MemberChoice;
use Kcms\Features\Registration\Domain\Extensions\MembersDenied;
use Kcms\Features\Registration\Domain\Extensions\MembersFailure;
use Kcms\Features\Registration\Domain\Extensions\Memberships;
use Kcms\Features\Registration\Domain\Extensions\MembersUnavailable;
use Kcms\Features\Registration\Domain\Extensions\StatusChoice;
use Kcms\Features\Registration\Domain\Extensions\StatusesDenied;
use Kcms\Features\Registration\Domain\Extensions\StatusesFailure;
use Kcms\Features\Registration\Domain\Extensions\StatusesUnavailable;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationPermission;

/**
 * The member of a registration request in the Members feature. Handling
 * a request includes choosing among the members without an account,
 * creating a member, and linking an existing one to the new account, so
 * the caller who may handle requests is lent members.view,
 * members.create, and members.all.manage, and access.users.view to check the
 * new account when linking, for exactly these steps (ADR 027).
 */
final readonly class MembersRegistrationMemberships implements Memberships
{
    public function __construct(
        private MembersFacade $members,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function members(): array|MembersFailure
    {
        $names = $this->security->delegate(RegistrationPermission::Manage, [MembersPermission::View], fn (): array|MemberNamesFailure => $this->members->memberNames());
        if ($names instanceof DelegateFailure) {
            return new MembersDenied($names->principalIsAnonymous);
        }
        if ($names instanceof MemberNamesFailure) {
            return match (true) {
                $names instanceof MemberNamesDenied => new MembersDenied($names->principalIsAnonymous),
                $names instanceof MemberNamesUnavailable => MembersUnavailable::Failed,
            };
        }

        return array_values(array_map(
            static fn (MemberName $member): MemberChoice => new MemberChoice($member->id, $member->name),
            array_filter($names, static fn (MemberName $member): bool => !$member->hasAccount),
        ));
    }

    #[\NoDiscard]
    public function statuses(): array|StatusesFailure
    {
        $statuses = $this->security->delegate(RegistrationPermission::Manage, [MembersPermission::View], fn (): array|MembersStatusesFailure => $this->members->statuses());
        if ($statuses instanceof DelegateFailure) {
            return new StatusesDenied($statuses->principalIsAnonymous);
        }
        if ($statuses instanceof MembersStatusesFailure) {
            return match (true) {
                $statuses instanceof MembersStatusesDenied => new StatusesDenied($statuses->principalIsAnonymous),
                $statuses instanceof MembersStatusesUnavailable => StatusesUnavailable::Failed,
            };
        }

        return array_map(static fn (StatusView $status): StatusChoice => new StatusChoice($status->id, $status->displayName), $statuses);
    }

    #[\NoDiscard]
    public function createMember(string $firstName, string $lastName, string $statusId, string $since, string $accountId): ?CreateMemberFailure
    {
        $created = $this->security->delegate(
            RegistrationPermission::Manage,
            [MembersPermission::Create],
            fn (): MembersCreateMemberFailure|string => $this->members->createMember($firstName, $lastName, $statusId, $since, $accountId),
        );

        return match (true) {
            $created instanceof DelegateFailure => new CreateMemberDenied($created->principalIsAnonymous),
            $created instanceof MembersCreateMemberDenied => new CreateMemberDenied($created->principalIsAnonymous),
            $created instanceof MembersCreateMemberRefused => match ($created) {
                MembersCreateMemberRefused::UnknownMember => CreateMemberRefused::UnknownMember,
                MembersCreateMemberRefused::AccountLinked => CreateMemberRefused::AccountLinked,
                MembersCreateMemberRefused::UnknownStatus => CreateMemberRefused::UnknownStatus,
                MembersCreateMemberRefused::RandomnessFailed, MembersCreateMemberRefused::DatabaseFailed => CreateMemberRefused::Failed,
            },
            is_string($created) => null,
        };
    }

    #[\NoDiscard]
    public function linkMember(string $memberId, string $accountId): ?LinkMemberFailure
    {
        $linked = $this->security->delegate(
            RegistrationPermission::Manage,
            [MembersPermission::View, MembersPermission::AllManage, AccessPermission::ViewUsers],
            fn (): ?LinkMemberFailure => $this->link($memberId, $accountId),
        );

        return $linked instanceof DelegateFailure ? new LinkMemberDenied($linked->principalIsAnonymous) : $linked;
    }

    /**
     * The steps of linkMember(), which run with the lent permissions.
     */
    #[\NoDiscard]
    private function link(string $memberId, string $accountId): ?LinkMemberFailure
    {
        $member = $this->members->member($memberId);
        if ($member instanceof MemberFailure) {
            return match (true) {
                $member instanceof MemberDenied => new LinkMemberDenied($member->principalIsAnonymous),
                $member instanceof MemberRefused => match ($member) {
                    MemberRefused::UnknownMember => LinkMemberRefused::UnknownMember,
                    MemberRefused::DatabaseFailed => LinkMemberRefused::Failed,
                },
            };
        }
        // linkAccount() would move the member's link, so a member with an account is refused here.
        if (null !== $member->accountId) {
            return LinkMemberRefused::MemberHasAccount;
        }
        $linked = $this->members->linkAccount($memberId, $accountId);
        if ($linked instanceof LinkAccountFailure) {
            return match (true) {
                $linked instanceof LinkAccountDenied => new LinkMemberDenied($linked->principalIsAnonymous),
                $linked instanceof LinkAccountRefused => match ($linked) {
                    LinkAccountRefused::UnknownMember => LinkMemberRefused::UnknownMember,
                    LinkAccountRefused::UnknownAccount => LinkMemberRefused::UnknownAccount,
                    LinkAccountRefused::AccountLinked => LinkMemberRefused::AccountLinked,
                    // link() refuses a member with an account, so no account loses its member here.
                    LinkAccountRefused::AccountNeedsMember, LinkAccountRefused::AccountsUnavailable, LinkAccountRefused::DatabaseFailed => LinkMemberRefused::Failed,
                },
            };
        }

        return null;
    }
}
