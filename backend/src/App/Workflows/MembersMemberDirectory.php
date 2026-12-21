<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Features\Members\Domain\PublicApi\MemberName;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesDenied;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesFailure;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Semesters\Domain\Extensions\DirectoryMember;
use Kcms\Features\Semesters\Domain\Extensions\MemberDirectory;

/**
 * The members of the Members feature for the Semesters feature. Reading
 * them needs members.view, so the caller of a Semesters operation that
 * shows members needs that permission too.
 */
final readonly class MembersMemberDirectory implements MemberDirectory
{
    public function __construct(private MembersFacade $members) {}

    public function members(): array
    {
        $names = $this->members->memberNames();
        if ($names instanceof MemberNamesFailure) {
            // Transitional (ADR 037): Semesters is migrated in a later slice.
            throw match (true) {
                $names instanceof MemberNamesDenied => new AuthorizationFailed(MembersPermission::View->permissionName(), $names->principalIsAnonymous),
                $names instanceof MemberNamesUnavailable => new \RuntimeException(sprintf('Cannot list the members: %s.', $names->name)),
            };
        }

        return array_map(
            static fn (MemberName $member): DirectoryMember => new DirectoryMember($member->id, $member->name),
            $names,
        );
    }
}
