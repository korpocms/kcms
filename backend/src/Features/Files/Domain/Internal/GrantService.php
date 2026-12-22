<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Core\Security\PublicApi\DescribeGroupsFailure;
use Kcms\Core\Security\PublicApi\DirectoryGroup;
use Kcms\Core\Security\PublicApi\GroupDirectory;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Features\Files\Domain\Model\ActivityAction;
use Kcms\Features\Files\Domain\Model\Grant;
use Kcms\Features\Files\Domain\Model\Level;
use Kcms\Features\Files\Domain\Model\Node;
use Kcms\Features\Files\Domain\Ports\GrantedDirectoriesFailure;
use Kcms\Features\Files\Domain\Ports\NodeStore;
use Kcms\Features\Files\Domain\Ports\PathFailure;

/**
 * The grants of directories (ADR 040): who sees them, who changes them,
 * and what happens to them when a group is deleted. Everyone who can
 * read a directory sees its grants; writers of its parent change them,
 * and only managers those of a root. Grants whose group GroupDirectory no
 * longer knows are stale and shown only to those who may change them.
 */
final readonly class GrantService
{
    /** The kinds of groups that can be granted: positions and statuses, not members (ADR 040). */
    private const array GRANTABLE = ['semesters.position:', 'members.status:'];

    public function __construct(
        private NodeStore $store,
        private NodeService $nodes,
        private ActivityService $activity,
        private GroupDirectory $groups,
    ) {}

    /**
     * The grants of the directory and what it holds directly, as far as
     * the principal may see it.
     */
    #[\NoDiscard]
    public function info(string $directoryId, Principal $principal, bool $isManager): DirectoryInfo|DirectoryInfoFailure
    {
        $listing = $this->nodes->list($directoryId, $principal, $isManager);
        if ($listing instanceof ListFailure) {
            return match ($listing) {
                ListFailure::UnknownDirectory => DirectoryInfoFailure::UnknownDirectory,
                ListFailure::DatabaseFailed => DirectoryInfoFailure::DatabaseFailed,
            };
        }
        $directory = $listing->directory ?? throw new Unrecoverable('the listing of a directory has the directory');
        $canEditGrants = PathAccess::canEditGrants($directory->parentSteps(), $principal, $isManager);
        $grants = $this->described($directory->grants[$directoryId] ?? []);
        if ($grants instanceof DescribeGroupsFailure) {
            return DirectoryInfoFailure::GroupsFailed;
        }
        if (!$canEditGrants) {
            $grants = array_values(array_filter($grants, static fn (DescribedGrant $grant): bool => null !== $grant->group));
        }
        $files = array_values(array_filter($listing->entries, static fn (Node $node): bool => !$node->isDirectory()));

        return new DirectoryInfo(
            $directory,
            $grants,
            $canEditGrants,
            count($files),
            count($listing->entries) - count($files),
            array_sum(array_map(static fn (Node $file): int => $file->size ?? 0, $files)),
        );
    }

    /**
     * Replaces every grant of the directory and records the change in the
     * activity log. Only positions and statuses can be granted; a group
     * the directory does not grant already must be known, while a stale
     * grant may stay until someone removes it.
     *
     * @param array<string, Level> $grants the level by group reference
     *
     * @return list<DescribedGrant>|SetGrantsFailure the new grants, stale ones included
     */
    #[\NoDiscard]
    public function setGrants(string $directoryId, array $grants, Principal $principal, bool $isManager, ?string $userRef): array|SetGrantsFailure
    {
        $path = $this->store->path($directoryId);
        if ($path instanceof PathFailure) {
            return match ($path) {
                PathFailure::NotFound => SetGrantsFailure::UnknownDirectory,
                PathFailure::DatabaseFailed => SetGrantsFailure::DatabaseFailed,
            };
        }
        if (!$path->node()->isDirectory() || !PathAccess::evaluate($path->steps(), $principal, $isManager)->canRead()) {
            return SetGrantsFailure::UnknownDirectory;
        }
        if (!PathAccess::canEditGrants($path->parentSteps(), $principal, $isManager)) {
            return SetGrantsFailure::NotPermitted;
        }
        $refs = array_map(strval(...), array_keys($grants));
        foreach ($refs as $ref) {
            if (!self::isGrantable($ref)) {
                return SetGrantsFailure::UnknownGroup;
            }
        }
        $groups = [] === $refs ? [] : $this->groups->describe($refs);
        if ($groups instanceof DescribeGroupsFailure) {
            return SetGrantsFailure::GroupsFailed;
        }
        $current = $path->grants[$directoryId] ?? [];
        foreach ($refs as $ref) {
            if (!isset($groups[$ref]) && !isset($current[$ref])) {
                return SetGrantsFailure::UnknownGroup;
            }
        }
        $described = self::describe($grants, $groups);
        if ($grants == $current) {
            return $described;
        }
        $entries = $this->activity->entries(ActivityAction::Grants, [[
            'path' => $path->label(),
            'detail' => ['before' => self::levels($current), 'after' => self::levels($grants)],
        ]], $userRef);
        if ($entries instanceof ActivityEntryFailure) {
            return match ($entries) {
                ActivityEntryFailure::RandomnessFailed => SetGrantsFailure::RandomnessFailed,
                ActivityEntryFailure::DatabaseFailed => SetGrantsFailure::DatabaseFailed,
            };
        }
        $list = array_map(static fn (DescribedGrant $grant): Grant => $grant->grant, $described);
        $entry = $entries[0] ?? throw new Unrecoverable('one change makes one entry');

        return null === $this->store->replaceGrants($directoryId, $list, $entry) ? $described : SetGrantsFailure::DatabaseFailed;
    }

    /**
     * The directories that grant the group access, with their paths.
     *
     * @return GrantsOfFailure|list<GrantedDirectory>
     */
    #[\NoDiscard]
    public function grantsOf(string $groupRef): array|GrantsOfFailure
    {
        $levels = $this->store->grantedDirectories($groupRef);
        if ($levels instanceof GrantedDirectoriesFailure) {
            return GrantsOfFailure::DatabaseFailed;
        }
        $directories = [];
        foreach ($levels as $id => $level) {
            $path = $this->store->path((string) $id);
            if ($path instanceof PathFailure) {
                return GrantsOfFailure::DatabaseFailed;
            }
            $directories[] = new GrantedDirectory((string) $id, $path->label(), $level);
        }
        usort($directories, static fn (GrantedDirectory $a, GrantedDirectory $b): int => strcmp($a->path, $b->path));

        return $directories;
    }

    /**
     * Removes every grant to the group, when the group is deleted, and
     * records each removal in the activity log. Inside an open transaction
     * it joins that one.
     */
    #[\NoDiscard]
    public function revokeAll(string $groupRef, ?string $userRef): ?RevokeAllFailure
    {
        $directories = $this->grantsOf($groupRef);
        if ($directories instanceof GrantsOfFailure) {
            return RevokeAllFailure::DatabaseFailed;
        }
        if ([] === $directories) {
            return null;
        }
        $entries = $this->activity->entries(
            ActivityAction::Revoke,
            array_map(static fn (GrantedDirectory $directory): array => ['path' => $directory->path, 'detail' => ['group' => $groupRef, 'level' => $directory->level->value]], $directories),
            $userRef,
        );
        if ($entries instanceof ActivityEntryFailure) {
            return match ($entries) {
                ActivityEntryFailure::RandomnessFailed => RevokeAllFailure::RandomnessFailed,
                ActivityEntryFailure::DatabaseFailed => RevokeAllFailure::DatabaseFailed,
            };
        }

        return null === $this->store->revokeGroup($groupRef, $entries) ? null : RevokeAllFailure::DatabaseFailed;
    }

    private static function isGrantable(string $ref): bool
    {
        foreach (self::GRANTABLE as $prefix) {
            if (str_starts_with($ref, $prefix) && strlen($ref) > strlen($prefix)) {
                return true;
            }
        }

        return false;
    }

    /**
     * The grants with their groups.
     *
     * @param array<string, Level> $grants
     *
     * @return DescribeGroupsFailure|list<DescribedGrant>
     */
    #[\NoDiscard]
    private function described(array $grants): array|DescribeGroupsFailure
    {
        if ([] === $grants) {
            return [];
        }
        $groups = $this->groups->describe(array_map(strval(...), array_keys($grants)));
        if ($groups instanceof DescribeGroupsFailure) {
            return $groups;
        }

        return self::describe($grants, $groups);
    }

    /**
     * Known groups by name, stale ones last by reference.
     *
     * @param array<string, Level>          $grants
     * @param array<string, DirectoryGroup> $groups
     *
     * @return list<DescribedGrant>
     */
    private static function describe(array $grants, array $groups): array
    {
        $described = [];
        foreach ($grants as $ref => $level) {
            $described[] = new DescribedGrant(new Grant((string) $ref, $level), $groups[$ref] ?? null);
        }
        usort($described, static fn (DescribedGrant $a, DescribedGrant $b): int => [null === $a->group ? 1 : 0, mb_strtolower($a->group->name ?? ''), $a->grant->groupRef] <=> [null === $b->group ? 1 : 0, mb_strtolower($b->group->name ?? ''), $b->grant->groupRef]);

        return $described;
    }

    /**
     * @param array<string, Level> $grants
     *
     * @return array<string, string>
     */
    private static function levels(array $grants): array
    {
        return array_map(static fn (Level $level): string => $level->value, $grants);
    }
}
