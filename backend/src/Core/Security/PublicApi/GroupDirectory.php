<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

/**
 * The groups of every feature that defines them (ADR 036), for a feature
 * that grants groups access to its objects. App implements it once with
 * the facades of those features.
 */
interface GroupDirectory
{
    /**
     * The groups that can be chosen whose name contains the query,
     * ignoring case, for a picker. Archived groups are left out.
     *
     * @param int $limit the most groups to return
     *
     * @return list<DirectoryGroup>|SearchGroupsFailure ordered by name
     */
    #[\NoDiscard]
    public function search(string $query, int $limit): array|SearchGroupsFailure;

    /**
     * The known groups among the references, archived ones included.
     * Unknown references are left out, so the caller shows their grants
     * as stale.
     *
     * @param list<string> $refs
     *
     * @return array<string, DirectoryGroup>|DescribeGroupsFailure by reference
     */
    #[\NoDiscard]
    public function describe(array $refs): array|DescribeGroupsFailure;
}
