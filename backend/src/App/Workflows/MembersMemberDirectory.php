<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Members\Domain\PublicApi\MemberName;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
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
        return array_map(
            static fn (MemberName $member): DirectoryMember => new DirectoryMember($member->id, $member->name),
            $this->members->memberNames(),
        );
    }
}
