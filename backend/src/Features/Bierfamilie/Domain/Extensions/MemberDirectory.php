<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\Extensions;

/**
 * The members of the association, to name a Leibbursch and the Leibfüchse,
 * to choose a Leibbursch from, and to tell whether a member exists. App
 * implements it with the feature that owns members, which this feature
 * does not know (ADR 001); that feature may check permissions of its own.
 */
interface MemberDirectory
{
    /**
     * Every member, including those who left or died, to name the
     * Leibbursch and Leibfüchse already recorded; with onlyChoosable, only
     * those the caller may choose as Leibbursch.
     *
     * @return list<DirectoryMember>|MembersFailure ordered for display
     */
    #[\NoDiscard]
    public function members(bool $onlyChoosable = false): array|MembersFailure;

    /**
     * Whether the member exists and the caller may see them; a member the
     * caller may not see answers like a missing one (ADR 039).
     */
    #[\NoDiscard]
    public function isVisible(string $memberRef): bool|IsVisibleFailure;
}
