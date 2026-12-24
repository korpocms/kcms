<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Ports;

use Kcms\Features\Files\Domain\Model\ActivityCursor;
use Kcms\Features\Files\Domain\Model\ActivityEntry;
use Kcms\Features\Files\Domain\Model\DirectoryWithGrants;
use Kcms\Features\Files\Domain\Model\Grant;
use Kcms\Features\Files\Domain\Model\Level;
use Kcms\Features\Files\Domain\Model\Node;
use Kcms\Features\Files\Domain\Model\NodeOrder;
use Kcms\Features\Files\Domain\Model\NodePath;
use Kcms\Features\Files\Domain\Model\NodeSearch;
use Kcms\Features\Files\Domain\Model\NodeSearchPage;
use Kcms\Features\Files\Domain\Model\RootSize;
use Kcms\Features\Files\Domain\Model\SubtreeNode;

/**
 * The directories, files, and grants of the Dateiablage (ADR 040).
 */
interface NodeStore
{
    /**
     * The node with its ancestors and their grants, read in one recursive
     * query.
     */
    #[\NoDiscard]
    public function path(string $id): NodePath|PathFailure;

    /**
     * The nodes in the directory, or the roots for null, in no particular
     * order.
     *
     * @return ChildrenFailure|list<Node>
     */
    #[\NoDiscard]
    public function children(?string $directoryId): array|ChildrenFailure;

    /**
     * The grants of the directories; a directory without grants is left
     * out.
     *
     * @param list<string> $directoryIds
     *
     * @return array<string, array<string, Level>>|GrantsOfFailure the level by group reference, by directory ID
     */
    #[\NoDiscard]
    public function grantsOf(array $directoryIds): array|GrantsOfFailure;

    /**
     * The node in the directory, or among the roots for null, whose name
     * has this key (NodeName::key()).
     */
    #[\NoDiscard]
    public function childByKey(?string $parentId, string $nameKey): ChildByKeyFailure|Node;

    /**
     * Adds the node, and for a directory its grants, in one transaction.
     * A name whose key the directory already holds is refused.
     *
     * @param list<Grant> $grants
     */
    #[\NoDiscard]
    public function insert(Node $node, array $grants = []): ?InsertNodeFailure;

    /**
     * Stores the node's parent, name, media type, size, and change; the
     * creation stays. A name whose key the directory already holds is
     * refused. An activity entry is recorded in the same transaction, in
     * which a move also deletes the file it replaces.
     *
     * @param null|string $replacedId a file in the node's new directory that the node replaces
     */
    #[\NoDiscard]
    public function update(Node $node, ?ActivityEntry $activity = null, ?string $replacedId = null): ?UpdateNodeFailure;

    /**
     * Replaces every grant of the directory and records the change, in one
     * transaction; inside an open transaction it joins that one.
     *
     * @param list<Grant> $grants
     */
    #[\NoDiscard]
    public function replaceGrants(string $directoryId, array $grants, ActivityEntry $activity): ?ReplaceGrantsFailure;

    /**
     * The directories that grant the group access.
     *
     * @return array<string, Level>|GrantedDirectoriesFailure the level by directory ID
     */
    #[\NoDiscard]
    public function grantedDirectories(string $groupRef): array|GrantedDirectoriesFailure;

    /**
     * Removes every grant to the group and records the entries, in one
     * transaction; inside an open transaction, such as that of deleting
     * the group, it joins that one and commits nothing itself.
     *
     * @param list<ActivityEntry> $activities
     */
    #[\NoDiscard]
    public function revokeGroup(string $groupRef, array $activities): ?RevokeGroupFailure;

    /**
     * How many months entries of the activity log are kept.
     */
    #[\NoDiscard]
    public function activityRetentionMonths(): ActivityRetentionFailure|int;

    /**
     * Stores how many months entries of the activity log are kept.
     */
    #[\NoDiscard]
    public function saveActivityRetentionMonths(int $months): ?SaveRetentionFailure;

    /**
     * The nodes and everything below them, read in one recursive query;
     * IDs that do not exist are left out.
     *
     * @param list<string> $ids
     *
     * @return list<SubtreeNode>|SubtreeFailure
     */
    #[\NoDiscard]
    public function subtree(array $ids): array|SubtreeFailure;

    /**
     * Deletes the nodes and records the entries, in one transaction. A
     * directory is deleted only after everything in it, so the levels
     * come deepest first; the grants go with their directories.
     *
     * @param list<list<string>>  $levels     the node IDs by depth, deepest first
     * @param list<ActivityEntry> $activities
     */
    #[\NoDiscard]
    public function deleteNodes(array $levels, array $activities): ?DeleteNodesFailure;

    /**
     * Entries of the activity log that have not expired, newest first,
     * starting after the cursor.
     *
     * @return list<ActivityEntry>|ReadActivityFailure
     */
    #[\NoDiscard]
    public function activity(?ActivityCursor $after, \DateTimeImmutable $now, int $limit): array|ReadActivityFailure;

    /**
     * Every root with the total size of the files below it, by name.
     *
     * @return list<RootSize>|RootSizesFailure
     */
    #[\NoDiscard]
    public function rootSizes(): array|RootSizesFailure;

    /**
     * The IDs among the given ones that have a node.
     *
     * @param list<string> $ids
     *
     * @return ExistingIdsFailure|list<string>
     */
    #[\NoDiscard]
    public function existingIds(array $ids): array|ExistingIdsFailure;

    /**
     * Every directory with its parent, name, and grants, for deciding
     * access along all paths at once in a search (ADR 044).
     *
     * @return DirectoriesWithGrantsFailure|list<DirectoryWithGrants>
     */
    #[\NoDiscard]
    public function directoriesWithGrants(): array|DirectoriesWithGrantsFailure;

    /**
     * A page of the nodes that match the search in the order, and how
     * many match in all (ADR 044).
     */
    #[\NoDiscard]
    public function searchNodes(NodeSearch $search, NodeOrder $order, int $offset, int $limit): NodeSearchPage|SearchNodesFailure;

    /**
     * The names of the most recently changed nodes that match the search,
     * newest first, for the guess pass of search (ADR 044).
     *
     * @return array<string, string>|NewestFileNamesFailure the name by node ID
     */
    #[\NoDiscard]
    public function newestFileNames(NodeSearch $search, int $limit): array|NewestFileNamesFailure;

    /**
     * Every account that created or last changed a node, for filtering by
     * person (ADR 044).
     *
     * @return AuthorRefsFailure|list<string>
     */
    #[\NoDiscard]
    public function authorRefs(): array|AuthorRefsFailure;
}
