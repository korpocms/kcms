<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Extensions;

/**
 * The names of the users who caused log entries. App implements it with
 * the feature that owns accounts, which this feature does not know
 * (ADR 001). Names are only shown, never written into entries (ADR 035).
 */
interface UserNames
{
    /**
     * The display names of the users with these IDs. An ID without a user
     * is left out: the user was deleted.
     *
     * @param list<string> $ids
     *
     * @return array<string, string>|UserNamesFailure the names by user ID
     */
    #[\NoDiscard]
    public function names(array $ids): array|UserNamesFailure;
}
