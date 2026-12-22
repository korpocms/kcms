<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * Told when a member was deleted, so another feature deletes what it
 * keeps about the member. App implements it with that feature's facade.
 * A failure does not bring the member back: the facade logs it, and the
 * rows left behind name a member nobody sees.
 */
interface MemberDeletionListener
{
    #[\NoDiscard]
    public function memberDeleted(string $memberRef): ?MemberDeletedFailure;
}
