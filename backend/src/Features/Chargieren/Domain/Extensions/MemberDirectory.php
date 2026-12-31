<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Extensions;

/**
 * The members of the association, to name the participants of a
 * Chargiertermin and to choose them from. App implements it with the
 * feature that owns members, which this feature does not know (ADR 001).
 */
interface MemberDirectory
{
    /**
     * Every member, including those who left or died, so a recorded
     * participant stays named.
     *
     * @return list<DirectoryMember>|NamesFailure ordered for display
     */
    #[\NoDiscard]
    public function names(): array|NamesFailure;
}
