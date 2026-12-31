<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Extensions;

/**
 * The members of the association, to tell whether one exists. App
 * implements it with the feature that owns members, which this feature
 * does not know (ADR 001).
 */
interface MemberDirectory
{
    /**
     * Whether the member exists and the caller may see them; a member the
     * caller may not see answers like a missing one (ADR 039).
     */
    #[\NoDiscard]
    public function isVisible(string $memberId): bool|IsVisibleFailure;
}
