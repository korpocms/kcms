<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Extensions;

/**
 * The dates of other features that belong in the principal's personal feed
 * and in the calendar on its devices (ADR 038). App implements it with
 * those features, which decide what the principal gets. It is never asked
 * for an anonymous principal, so the public feed has none of them.
 */
interface FurtherEntries
{
    /**
     * The entries from one year back onward. Calendar apps delete their
     * copies of what is missing, so entries that cannot be read are a
     * failure, never left out.
     *
     * @return FurtherEntriesFailure|list<FurtherEntry>
     */
    #[\NoDiscard]
    public function entries(): array|FurtherEntriesFailure;
}
