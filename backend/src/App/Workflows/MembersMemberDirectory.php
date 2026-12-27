<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Members\Domain\PublicApi\DirectoryDenied;
use Kcms\Features\Members\Domain\PublicApi\DirectoryFailure;
use Kcms\Features\Members\Domain\PublicApi\DirectoryPerson;
use Kcms\Features\Members\Domain\PublicApi\DirectoryUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MemberName;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesDenied;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesFailure;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\ProfileFailure;
use Kcms\Features\Members\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Semesters\Domain\Extensions\DirectoryMember;
use Kcms\Features\Semesters\Domain\Extensions\DirectoryMembership;
use Kcms\Features\Semesters\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Semesters\Domain\Extensions\MemberDirectory;
use Kcms\Features\Semesters\Domain\Extensions\MembersDenied;
use Kcms\Features\Semesters\Domain\Extensions\MembersFailure;
use Kcms\Features\Semesters\Domain\Extensions\MembershipsDenied;
use Kcms\Features\Semesters\Domain\Extensions\MembershipsFailure;
use Kcms\Features\Semesters\Domain\Extensions\MembershipsUnavailable;
use Kcms\Features\Semesters\Domain\Extensions\MembersUnavailable;

/**
 * The members of the Members feature for the Semesters feature. Reading
 * them needs members.view, so the caller of a Semesters operation that
 * shows members needs that permission too. Whether one member is visible
 * follows the caller's access to the member's profile. The memberships
 * come from the directory, which every logged-in user reads.
 */
final readonly class MembersMemberDirectory implements MemberDirectory
{
    public function __construct(private MembersFacade $members) {}

    #[\NoDiscard]
    public function members(): array|MembersFailure
    {
        $names = $this->members->memberNames();
        if ($names instanceof MemberNamesFailure) {
            return match (true) {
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
    public function memberships(): array|MembershipsFailure
    {
        $directory = $this->members->directory();
        if ($directory instanceof DirectoryFailure) {
            return match (true) {
                $directory instanceof DirectoryDenied => new MembershipsDenied($directory->principalIsAnonymous),
                $directory instanceof DirectoryUnavailable => MembershipsUnavailable::Failed,
            };
        }

        return array_map(
            static fn (DirectoryPerson $person): DirectoryMembership => new DirectoryMembership($person->id, $person->firstName.' '.$person->lastName, $person->joinedOn, $person->leftAt, $person->diedAt),
            $directory->people,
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
