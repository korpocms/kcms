<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Extensions;

/**
 * The members that can hold a position. App implements it with the
 * feature that owns members, which this feature does not know (ADR 001).
 */
interface MemberDirectory
{
    /**
     * @return list<DirectoryMember> ordered for display
     */
    public function members(): array;
}
