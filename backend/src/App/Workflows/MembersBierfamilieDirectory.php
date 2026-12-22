<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Bierfamilie\Domain\Extensions\DirectoryMember;
use Kcms\Features\Bierfamilie\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Bierfamilie\Domain\Extensions\MemberDirectory;
use Kcms\Features\Bierfamilie\Domain\Extensions\MembersDenied;
use Kcms\Features\Bierfamilie\Domain\Extensions\MembersFailure;
use Kcms\Features\Bierfamilie\Domain\Extensions\MembersUnavailable;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamiliePermission;
use Kcms\Features\Members\Domain\PublicApi\MemberName;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesDenied;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesFailure;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Members\Domain\PublicApi\ProfileFailure;
use Kcms\Features\Members\Domain\PublicApi\ProfileRefused;

/**
 * The members of the Members feature for the Bierfamilie feature. Whoever
 * sees a Bierfamilie, even only the own one, sees the names of the
 * Leibbursch and the Leibfüchse, so bierfamilie.own.view, which every
 * Bierfamilie permission includes, lends members.view for reading the
 * names, including those who left or died, so a recorded Leibbursch
 * stays named. Only callers who hold members.view themselves may choose
 * a former member as Leibbursch (PRD 005). Whether one member is visible
 * follows the caller's access to the member's profile; nothing is lent
 * for it.
 */
final readonly class MembersBierfamilieDirectory implements MemberDirectory
{
    public function __construct(
        private MembersFacade $members,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function members(bool $onlyChoosable = false): array|MembersFailure
    {
        // Checked before lending, so the caller's own permission decides.
        $includeFormer = !$onlyChoosable || $this->security->principal()->holds(MembersPermission::View);
        $names = $this->security->delegate(BierfamiliePermission::OwnView, [MembersPermission::View], fn (): array|MemberNamesFailure => $this->members->memberNames($includeFormer));
        if ($names instanceof DelegateFailure || $names instanceof MemberNamesFailure) {
            return match (true) {
                $names instanceof DelegateFailure => new MembersDenied($names->principalIsAnonymous),
                $names instanceof MemberNamesDenied => new MembersDenied($names->principalIsAnonymous),
                $names instanceof MemberNamesUnavailable => MembersUnavailable::Failed,
            };
        }

        return array_map(
            static fn (MemberName $member): DirectoryMember => new DirectoryMember($member->id, $member->name),
            $names,
        );
    }

    #[\NoDiscard]
    public function isVisible(string $memberRef): bool|IsVisibleFailure
    {
        // The profile frame decides who sees whom; it checks no permission of its own.
        $profile = $this->members->profile($memberRef);

        return match (true) {
            !$profile instanceof ProfileFailure => true,
            ProfileRefused::DatabaseFailed === $profile => IsVisibleFailure::Failed,
            default => false,
        };
    }
}
