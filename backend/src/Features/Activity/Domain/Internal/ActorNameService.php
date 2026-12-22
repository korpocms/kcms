<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Internal;

use Kcms\Features\Activity\Domain\Extensions\UserNames;
use Kcms\Features\Activity\Domain\Extensions\UserNamesFailure;

/**
 * Resolves the names of the users who caused log entries, all of a page
 * in one call, when the log is displayed (ADR 035).
 */
final readonly class ActorNameService
{
    public function __construct(private UserNames $users) {}

    /**
     * The names of the actors, by user ID. An actor without a name was
     * deleted.
     *
     * @param list<string> $actors user IDs, possibly repeated
     *
     * @return array<string, string>|ResolveNamesFailure
     */
    #[\NoDiscard]
    public function resolve(array $actors): array|ResolveNamesFailure
    {
        $ids = array_values(array_unique($actors));
        if ([] === $ids) {
            return [];
        }
        $names = $this->users->names($ids);

        return $names instanceof UserNamesFailure ? ResolveNamesFailure::NamesUnavailable : $names;
    }
}
