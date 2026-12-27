<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Extensions;

/**
 * The members that can hold a position, and whether a member exists.
 * App implements it with the feature that owns members, which this
 * feature does not know (ADR 001); that feature may check permissions of
 * its own.
 */
interface MemberDirectory
{
    /**
     * @return list<DirectoryMember>|MembersFailure ordered for display
     */
    #[\NoDiscard]
    public function members(): array|MembersFailure;

    /**
     * The members with the days their membership began and ended, for
     * every logged-in user; an anonymous caller is denied.
     *
     * @return list<DirectoryMembership>|MembershipsFailure ordered for display
     */
    #[\NoDiscard]
    public function memberships(): array|MembershipsFailure;

    /**
     * Whether the member exists and the caller may see them; a member the
     * caller may not see answers like a missing one (ADR 039).
     */
    #[\NoDiscard]
    public function isVisible(string $memberRef): bool|IsVisibleFailure;
}
