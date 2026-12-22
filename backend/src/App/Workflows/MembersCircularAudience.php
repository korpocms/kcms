<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Access\Domain\PublicApi\LoginAddressesDenied;
use Kcms\Features\Access\Domain\PublicApi\LoginAddressesFailure;
use Kcms\Features\Access\Domain\PublicApi\LoginAddressesUnavailable;
use Kcms\Features\Circulars\Domain\Extensions\AudienceMember;
use Kcms\Features\Circulars\Domain\Extensions\AudienceMembersFailure;
use Kcms\Features\Circulars\Domain\Extensions\AudienceStatus;
use Kcms\Features\Circulars\Domain\Extensions\AudienceStatusesFailure;
use Kcms\Features\Circulars\Domain\Extensions\CircularAudience;
use Kcms\Features\Circulars\Domain\PublicApi\CircularsPermission;
use Kcms\Features\Members\Domain\PublicApi\CurrentMember;
use Kcms\Features\Members\Domain\PublicApi\CurrentMembersDenied;
use Kcms\Features\Members\Domain\PublicApi\CurrentMembersFailure;
use Kcms\Features\Members\Domain\PublicApi\CurrentMembersUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Members\Domain\PublicApi\StatusesDenied;
use Kcms\Features\Members\Domain\PublicApi\StatusesFailure;
use Kcms\Features\Members\Domain\PublicApi\StatusesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\StatusView;

/**
 * The recipients of circulars from the Members and Access features. A
 * caller who may send circulars writes to members of any status (PRD
 * 009), so they are lent members.view to read the statuses and the
 * current members, and access.users.view for the login addresses, for
 * exactly these reads (ADR 027).
 */
final readonly class MembersCircularAudience implements CircularAudience
{
    public function __construct(
        private MembersFacade $members,
        private AccessFacade $access,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function statuses(): array|AudienceStatusesFailure
    {
        $statuses = $this->security->delegate(CircularsPermission::Send, [MembersPermission::View], fn (): array|StatusesFailure => $this->members->statuses());
        if ($statuses instanceof DelegateFailure) {
            return AudienceStatusesFailure::Denied;
        }
        if ($statuses instanceof StatusesFailure) {
            return match (true) {
                $statuses instanceof StatusesDenied => AudienceStatusesFailure::Denied,
                $statuses instanceof StatusesUnavailable => AudienceStatusesFailure::Failed,
            };
        }

        return array_map(static fn (StatusView $status): AudienceStatus => new AudienceStatus($status->id, $status->displayName), $statuses);
    }

    #[\NoDiscard]
    public function members(): array|AudienceMembersFailure
    {
        $members = $this->security->delegate(
            CircularsPermission::Send,
            [MembersPermission::View, AccessPermission::ViewUsers],
            fn (): array|AudienceMembersFailure => $this->currentMembers(),
        );

        return $members instanceof DelegateFailure ? AudienceMembersFailure::Denied : $members;
    }

    /**
     * The steps of members(), which run with the lent permissions: the
     * current members, and the login addresses of their accounts in one
     * call.
     *
     * @return AudienceMembersFailure|list<AudienceMember>
     */
    #[\NoDiscard]
    private function currentMembers(): array|AudienceMembersFailure
    {
        $members = $this->members->currentMembers();
        if ($members instanceof CurrentMembersFailure) {
            return match (true) {
                $members instanceof CurrentMembersDenied => AudienceMembersFailure::Denied,
                $members instanceof CurrentMembersUnavailable => AudienceMembersFailure::Failed,
            };
        }
        $userIds = array_values(array_unique(array_filter(array_map(static fn (CurrentMember $member): ?string => $member->userRef, $members), is_string(...))));
        $logins = [] === $userIds ? [] : $this->access->loginAddresses($userIds);
        if ($logins instanceof LoginAddressesFailure) {
            return match (true) {
                $logins instanceof LoginAddressesDenied => AudienceMembersFailure::Denied,
                $logins instanceof LoginAddressesUnavailable => AudienceMembersFailure::Failed,
            };
        }

        return array_map(
            static fn (CurrentMember $member): AudienceMember => new AudienceMember(
                $member->id,
                $member->name,
                $member->statusId,
                $member->email,
                null === $member->userRef ? null : ($logins[$member->userRef] ?? null),
            ),
            $members,
        );
    }
}
