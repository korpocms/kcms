<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Extensions;

/**
 * The members that can hold a position. App implements it with the
 * feature that owns members, which this feature does not know (ADR 001);
 * that feature may check permissions of its own.
 */
interface MemberDirectory
{
    /**
     * @return list<DirectoryMember>|MembersFailure ordered for display
     */
    #[\NoDiscard]
    public function members(): array|MembersFailure;
}
