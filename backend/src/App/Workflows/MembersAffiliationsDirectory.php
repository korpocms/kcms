<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Affiliations\Domain\Extensions\DirectoryMember;
use Kcms\Features\Affiliations\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Affiliations\Domain\Extensions\MemberDirectory;
use Kcms\Features\Affiliations\Domain\Extensions\MembersFailure;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsPermission;
use Kcms\Features\Members\Domain\PublicApi\MemberName;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesFailure;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Members\Domain\PublicApi\ProfileFailure;
use Kcms\Features\Members\Domain\PublicApi\ProfileRefused;

/**
 * The members of the Members feature for the Affiliations feature.
 * Whether one member is visible follows the caller's access to the
 * member's profile; nothing is lent for it. Whoever sees the memberships
 * of every member sees the names of those who belong to an organization
 * (PRD 017), so affiliations.all.view lends members.view for reading the
 * names; those who left or died are named only to callers who hold
 * members.view themselves, as in the Members feature's own lists.
 */
final readonly class MembersAffiliationsDirectory implements MemberDirectory
{
    public function __construct(
        private MembersFacade $members,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function isVisible(string $memberId): bool|IsVisibleFailure
    {
        // The profile frame decides who sees whom; it checks no permission of its own.
        $profile = $this->members->profile($memberId);

        return match (true) {
            !$profile instanceof ProfileFailure => true,
            ProfileRefused::DatabaseFailed === $profile => IsVisibleFailure::Failed,
            default => false,
        };
    }

    #[\NoDiscard]
    public function members(): array|MembersFailure
    {
        // Checked before lending, so the caller's own permission decides.
        $includeFormer = $this->security->principal()->holds(MembersPermission::View);
        $names = $this->security->delegate(AffiliationsPermission::AllView, [MembersPermission::View], fn (): array|MemberNamesFailure => $this->members->memberNames($includeFormer));
        if ($names instanceof DelegateFailure || $names instanceof MemberNamesFailure) {
            return MembersFailure::Failed;
        }

        return array_map(
            static fn (MemberName $member): DirectoryMember => new DirectoryMember($member->id, $member->name),
            $names,
        );
    }
}
