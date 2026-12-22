<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Ports;

use Kcms\Features\Files\Domain\Model\ActivityEntry;
use Kcms\Features\Files\Domain\Model\Grant;
use Kcms\Features\Files\Domain\Model\Level;
use Kcms\Features\Files\Domain\Model\Node;
use Kcms\Features\Files\Domain\Model\NodePath;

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
     * refused. An activity entry is recorded in the same transaction.
     */
    #[\NoDiscard]
    public function update(Node $node, ?ActivityEntry $activity = null): ?UpdateNodeFailure;

    /**
     * How many months the activity log keeps an entry (files_settings).
     */
    #[\NoDiscard]
    public function activityRetentionMonths(): ActivityRetentionFailure|int;
}
