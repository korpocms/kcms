<?php

declare(strict_types=1);

namespace Kcms\Features\Files\DataAccess;

use Doctrine\DBAL\Exception as DbalException;
use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Files\Domain\Model\ActivityAction;
use Kcms\Features\Files\Domain\Model\ActivityCursor;
use Kcms\Features\Files\Domain\Model\ActivityEntry;
use Kcms\Features\Files\Domain\Model\AuthorField;
use Kcms\Features\Files\Domain\Model\DirectoryWithGrants;
use Kcms\Features\Files\Domain\Model\Grant;
use Kcms\Features\Files\Domain\Model\Level;
use Kcms\Features\Files\Domain\Model\Node;
use Kcms\Features\Files\Domain\Model\NodeKind;
use Kcms\Features\Files\Domain\Model\NodeName;
use Kcms\Features\Files\Domain\Model\NodeOrder;
use Kcms\Features\Files\Domain\Model\NodePath;
use Kcms\Features\Files\Domain\Model\NodeSearch;
use Kcms\Features\Files\Domain\Model\NodeSearchPage;
use Kcms\Features\Files\Domain\Model\NodeSortField;
use Kcms\Features\Files\Domain\Model\RootSize;
use Kcms\Features\Files\Domain\Model\SubtreeNode;
use Kcms\Features\Files\Domain\Model\TimeField;
use Kcms\Features\Files\Domain\Ports\ActivityRetentionFailure;
use Kcms\Features\Files\Domain\Ports\AuthorRefsFailure;
use Kcms\Features\Files\Domain\Ports\ChildByKeyFailure;
use Kcms\Features\Files\Domain\Ports\ChildrenFailure;
use Kcms\Features\Files\Domain\Ports\DeleteNodesFailure;
use Kcms\Features\Files\Domain\Ports\DirectoriesWithGrantsFailure;
use Kcms\Features\Files\Domain\Ports\ExistingIdsFailure;
use Kcms\Features\Files\Domain\Ports\GrantedDirectoriesFailure;
use Kcms\Features\Files\Domain\Ports\GrantsOfFailure;
use Kcms\Features\Files\Domain\Ports\InsertNodeFailure;
use Kcms\Features\Files\Domain\Ports\NewestFileNamesFailure;
use Kcms\Features\Files\Domain\Ports\NodeStore;
use Kcms\Features\Files\Domain\Ports\PathFailure;
use Kcms\Features\Files\Domain\Ports\ReadActivityFailure;
use Kcms\Features\Files\Domain\Ports\ReplaceGrantsFailure;
use Kcms\Features\Files\Domain\Ports\RevokeGroupFailure;
use Kcms\Features\Files\Domain\Ports\RootSizesFailure;
use Kcms\Features\Files\Domain\Ports\SaveRetentionFailure;
use Kcms\Features\Files\Domain\Ports\SearchNodesFailure;
use Kcms\Features\Files\Domain\Ports\SubtreeFailure;
use Kcms\Features\Files\Domain\Ports\UpdateNodeFailure;
use Psr\Log\LoggerInterface;

/**
 * The tables of the Files feature, read and written with plain SQL
 * (ADR 040). A failed statement or a stored value that does not parse is
 * logged here, with the details the failures leave out.
 */
final readonly class SqlNodeStore implements NodeStore
{
    private const string DATE_TIME = 'Y-m-d H:i:s';

    private const string COLUMNS = 'id, parent_id, kind, name, media_type, size, created_by, created_at, updated_by, updated_at';

    /** MySQL's and MariaDB's error code of a duplicate key. */
    private const int DUPLICATE_KEY = 1062;

    /**
     * Deeper than any real tree: a path longer than this is a cycle,
     * which no operation creates, and the query stops instead of looping.
     */
    private const int MAX_DEPTH = 500;

    /** The most values in one `IN (…)` list; longer lists are split. */
    private const int IN_CHUNK = 1000;

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function path(string $id): NodePath|PathFailure
    {
        $rows = $this->fetchAll(
            'Node path not read',
            'WITH RECURSIVE path AS (
                SELECT '.self::COLUMNS.', 0 AS depth FROM files_node WHERE id = ?
                UNION ALL
                SELECT n.id, n.parent_id, n.kind, n.name, n.media_type, n.size, n.created_by, n.created_at, n.updated_by, n.updated_at, p.depth + 1
                FROM files_node n JOIN path p ON n.id = p.parent_id
                WHERE p.depth < ?
            )
            SELECT p.*, g.group_ref, g.level FROM path p
            LEFT JOIN files_grant g ON g.directory_id = p.id AND p.kind = \'directory\'
            ORDER BY p.depth DESC',
            [$id, self::MAX_DEPTH],
        );
        if (null === $rows) {
            return PathFailure::DatabaseFailed;
        }
        $nodes = [];
        $grants = [];
        foreach ($rows as $row) {
            $nodeId = self::string($row, 'id');
            if (!isset($nodes[$nodeId])) {
                $node = $this->nodeOf($row);
                if (null === $node) {
                    return PathFailure::DatabaseFailed;
                }
                $nodes[$nodeId] = $node;
            }
            if (null !== ($row['group_ref'] ?? null)) {
                $level = $this->levelOf($row);
                if (null === $level) {
                    return PathFailure::DatabaseFailed;
                }
                $grants[$nodeId][self::string($row, 'group_ref')] = $level;
            }
        }
        $nodes = array_values($nodes);
        if ([] === $nodes) {
            return PathFailure::NotFound;
        }
        if (null !== $nodes[0]->parentId) {
            $this->logger->error('Node path without its root', ['node' => $id]);

            return PathFailure::DatabaseFailed;
        }

        return new NodePath($nodes, $grants);
    }

    #[\NoDiscard]
    public function children(?string $directoryId): array|ChildrenFailure
    {
        $rows = null === $directoryId
            ? $this->fetchAll('Roots not read', 'SELECT '.self::COLUMNS.' FROM files_node WHERE parent_id IS NULL')
            : $this->fetchAll('Children not read', 'SELECT '.self::COLUMNS.' FROM files_node WHERE parent_id = ?', [$directoryId]);
        if (null === $rows) {
            return ChildrenFailure::DatabaseFailed;
        }
        $nodes = [];
        foreach ($rows as $row) {
            $node = $this->nodeOf($row);
            if (null === $node) {
                return ChildrenFailure::DatabaseFailed;
            }
            $nodes[] = $node;
        }

        return $nodes;
    }

    #[\NoDiscard]
    public function grantsOf(array $directoryIds): array|GrantsOfFailure
    {
        if ([] === $directoryIds) {
            return [];
        }
        $rows = $this->fetchAll(
            'Grants not read',
            'SELECT directory_id, group_ref, level FROM files_grant WHERE directory_id IN ('.implode(', ', array_fill(0, count($directoryIds), '?')).')',
            $directoryIds,
        );
        if (null === $rows) {
            return GrantsOfFailure::DatabaseFailed;
        }
        $grants = [];
        foreach ($rows as $row) {
            $level = $this->levelOf($row);
            if (null === $level) {
                return GrantsOfFailure::DatabaseFailed;
            }
            $grants[self::string($row, 'directory_id')][self::string($row, 'group_ref')] = $level;
        }

        return $grants;
    }

    #[\NoDiscard]
    public function childByKey(?string $parentId, string $nameKey): ChildByKeyFailure|Node
    {
        $rows = $this->fetchAll(
            'Node by name not read',
            'SELECT '.self::COLUMNS.' FROM files_node WHERE parent_key = ? AND name_key = ?',
            [$parentId ?? '', $nameKey],
        );
        if (null === $rows) {
            return ChildByKeyFailure::DatabaseFailed;
        }
        if ([] === $rows) {
            return ChildByKeyFailure::NotFound;
        }

        return $this->nodeOf($rows[0]) ?? ChildByKeyFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function insert(Node $node, array $grants = []): ?InsertNodeFailure
    {
        $connection = $this->persistence->connection();

        try {
            $connection->beginTransaction();
        } catch (DbalException $e) {
            $this->logger->error('Node not inserted', ['exception' => $e]);

            return InsertNodeFailure::DatabaseFailed;
        }
        $committed = false;

        try {
            $inserted = $this->persistence->executeStatement(
                'INSERT INTO files_node (id, parent_id, kind, name, name_key, media_type, size, created_by, created_at, updated_by, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $node->id,
                    $node->parentId,
                    $node->kind->value,
                    $node->name->value(),
                    $node->name->key(),
                    $node->mediaType,
                    $node->size,
                    $node->createdBy,
                    $node->createdAt->format(self::DATE_TIME),
                    $node->updatedBy,
                    $node->updatedAt->format(self::DATE_TIME),
                ],
            );
            if ($inserted instanceof ExecuteStatementFailure) {
                if (self::DUPLICATE_KEY === $inserted->errorCode) {
                    return InsertNodeFailure::NameTaken;
                }
                $this->logger->error('Node not inserted', ['failure' => $inserted]);

                return InsertNodeFailure::DatabaseFailed;
            }
            foreach ($grants as $grant) {
                if (!$this->execute('Grant not inserted', 'INSERT INTO files_grant (directory_id, group_ref, level) VALUES (?, ?, ?)', [$node->id, $grant->groupRef, $grant->level->value])) {
                    return InsertNodeFailure::DatabaseFailed;
                }
            }

            try {
                $connection->commit();
            } catch (DbalException $e) {
                $this->logger->error('Node not inserted', ['exception' => $e]);

                return InsertNodeFailure::DatabaseFailed;
            }
            $committed = true;
        } finally {
            if (!$committed) {
                $this->rollBack();
            }
        }

        return null;
    }

    #[\NoDiscard]
    public function update(Node $node, ?ActivityEntry $activity = null, ?string $replacedId = null): ?UpdateNodeFailure
    {
        $connection = $this->persistence->connection();

        try {
            $connection->beginTransaction();
        } catch (DbalException $e) {
            $this->logger->error('Node not updated', ['exception' => $e]);

            return UpdateNodeFailure::DatabaseFailed;
        }
        $committed = false;

        try {
            if (null !== $replacedId && !$this->execute('Replaced file not deleted', 'DELETE FROM files_node WHERE id = ? AND kind = \'file\'', [$replacedId])) {
                return UpdateNodeFailure::DatabaseFailed;
            }
            $updated = $this->persistence->executeStatement(
                'UPDATE files_node SET parent_id = ?, name = ?, name_key = ?, media_type = ?, size = ?, updated_by = ?, updated_at = ? WHERE id = ?',
                [
                    $node->parentId,
                    $node->name->value(),
                    $node->name->key(),
                    $node->mediaType,
                    $node->size,
                    $node->updatedBy,
                    $node->updatedAt->format(self::DATE_TIME),
                    $node->id,
                ],
            );
            if ($updated instanceof ExecuteStatementFailure) {
                if (self::DUPLICATE_KEY === $updated->errorCode) {
                    return UpdateNodeFailure::NameTaken;
                }
                $this->logger->error('Node not updated', ['failure' => $updated]);

                return UpdateNodeFailure::DatabaseFailed;
            }
            if (null !== $activity && !$this->recordActivity($activity)) {
                return UpdateNodeFailure::DatabaseFailed;
            }

            try {
                $connection->commit();
            } catch (DbalException $e) {
                $this->logger->error('Node not updated', ['exception' => $e]);

                return UpdateNodeFailure::DatabaseFailed;
            }
            $committed = true;
        } finally {
            if (!$committed) {
                $this->rollBack();
            }
        }

        return null;
    }

    #[\NoDiscard]
    public function replaceGrants(string $directoryId, array $grants, ActivityEntry $activity): ?ReplaceGrantsFailure
    {
        $replaced = $this->transactionally('Grants not replaced', function () use ($directoryId, $grants, $activity): bool {
            if (!$this->execute('Grants not deleted', 'DELETE FROM files_grant WHERE directory_id = ?', [$directoryId])) {
                return false;
            }
            foreach ($grants as $grant) {
                if (!$this->execute('Grant not inserted', 'INSERT INTO files_grant (directory_id, group_ref, level) VALUES (?, ?, ?)', [$directoryId, $grant->groupRef, $grant->level->value])) {
                    return false;
                }
            }

            return $this->recordActivity($activity);
        });

        return $replaced ? null : ReplaceGrantsFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function grantedDirectories(string $groupRef): array|GrantedDirectoriesFailure
    {
        $rows = $this->fetchAll('Grants of a group not read', 'SELECT directory_id, level FROM files_grant WHERE group_ref = ?', [$groupRef]);
        if (null === $rows) {
            return GrantedDirectoriesFailure::DatabaseFailed;
        }
        $directories = [];
        foreach ($rows as $row) {
            $level = $this->levelOf($row);
            if (null === $level) {
                return GrantedDirectoriesFailure::DatabaseFailed;
            }
            $directories[self::string($row, 'directory_id')] = $level;
        }

        return $directories;
    }

    #[\NoDiscard]
    public function revokeGroup(string $groupRef, array $activities): ?RevokeGroupFailure
    {
        $revoked = $this->transactionally('Grants of a group not revoked', function () use ($groupRef, $activities): bool {
            if (!$this->execute('Grants of a group not deleted', 'DELETE FROM files_grant WHERE group_ref = ?', [$groupRef])) {
                return false;
            }
            foreach ($activities as $activity) {
                if (!$this->recordActivity($activity)) {
                    return false;
                }
            }

            return true;
        });

        return $revoked ? null : RevokeGroupFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function activityRetentionMonths(): ActivityRetentionFailure|int
    {
        $rows = $this->fetchAll('Files settings not read', 'SELECT activity_retention_months FROM files_settings WHERE id = 1');
        $months = $rows[0]['activity_retention_months'] ?? null;
        if (!is_numeric($months)) {
            if (null !== $rows) {
                $this->logger->error('Files settings missing');
            }

            return ActivityRetentionFailure::DatabaseFailed;
        }

        return (int) $months;
    }

    #[\NoDiscard]
    public function saveActivityRetentionMonths(int $months): ?SaveRetentionFailure
    {
        return $this->execute('Files settings not saved', 'UPDATE files_settings SET activity_retention_months = ? WHERE id = 1', [$months]) ? null : SaveRetentionFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function subtree(array $ids): array|SubtreeFailure
    {
        if ([] === $ids) {
            return [];
        }
        $rows = $this->fetchAll(
            'Subtree not read',
            'WITH RECURSIVE tree AS (
                SELECT '.self::COLUMNS.', 0 AS depth, id AS start_id FROM files_node WHERE id IN ('.implode(', ', array_fill(0, count($ids), '?')).')
                UNION ALL
                SELECT n.id, n.parent_id, n.kind, n.name, n.media_type, n.size, n.created_by, n.created_at, n.updated_by, n.updated_at, t.depth + 1, t.start_id
                FROM files_node n JOIN tree t ON n.parent_id = t.id
                WHERE t.depth < ?
            )
            SELECT * FROM tree',
            [...$ids, self::MAX_DEPTH],
        );
        if (null === $rows) {
            return SubtreeFailure::DatabaseFailed;
        }
        $nodes = [];
        foreach ($rows as $row) {
            $node = $this->nodeOf($row);
            if (null === $node) {
                return SubtreeFailure::DatabaseFailed;
            }
            $nodes[] = new SubtreeNode($node, (int) self::string($row, 'depth'), self::string($row, 'start_id'));
        }

        return $nodes;
    }

    #[\NoDiscard]
    public function deleteNodes(array $levels, array $activities): ?DeleteNodesFailure
    {
        $deleted = $this->transactionally('Nodes not deleted', function () use ($levels, $activities): bool {
            foreach ($activities as $activity) {
                if (!$this->recordActivity($activity)) {
                    return false;
                }
            }
            // One statement per level: MySQL checks the parent key row by
            // row, so a directory goes only after everything in it.
            foreach ($levels as $ids) {
                foreach (array_chunk($ids, 500) as $chunk) {
                    if (!$this->execute('Nodes not deleted', 'DELETE FROM files_node WHERE id IN ('.implode(', ', array_fill(0, count($chunk), '?')).')', $chunk)) {
                        return false;
                    }
                }
            }

            return true;
        });

        return $deleted ? null : DeleteNodesFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function activity(?ActivityCursor $after, \DateTimeImmutable $now, int $limit): array|ReadActivityFailure
    {
        $sql = 'SELECT id, occurred_at, user_ref, action, path, detail, expires_at FROM files_activity WHERE expires_at > ?';
        $parameters = [$now->format(self::DATE_TIME)];
        if (null !== $after) {
            $occurredAt = $after->occurredAt->format(self::DATE_TIME);
            $sql .= ' AND (occurred_at < ? OR (occurred_at = ? AND id < ?))';
            $parameters = [...$parameters, $occurredAt, $occurredAt, $after->id];
        }
        $rows = $this->fetchAll('Activity not read', $sql.' ORDER BY occurred_at DESC, id DESC LIMIT '.max(1, $limit), $parameters);
        if (null === $rows) {
            return ReadActivityFailure::DatabaseFailed;
        }
        $entries = [];
        foreach ($rows as $row) {
            $entry = $this->activityOf($row);
            if (null === $entry) {
                return ReadActivityFailure::DatabaseFailed;
            }
            $entries[] = $entry;
        }

        return $entries;
    }

    #[\NoDiscard]
    public function rootSizes(): array|RootSizesFailure
    {
        $rows = $this->fetchAll(
            'Sizes of the roots not read',
            'WITH RECURSIVE tree AS (
                SELECT id AS root_id, id, size, 0 AS depth FROM files_node WHERE parent_id IS NULL
                UNION ALL
                SELECT t.root_id, n.id, n.size, t.depth + 1 FROM files_node n JOIN tree t ON n.parent_id = t.id
                WHERE t.depth < ?
            ),
            sizes AS (SELECT root_id, COALESCE(SUM(size), 0) AS total FROM tree GROUP BY root_id)
            SELECT '.implode(', ', array_map(static fn (string $column): string => 'r.'.$column, explode(', ', self::COLUMNS))).', s.total
            FROM files_node r JOIN sizes s ON s.root_id = r.id
            ORDER BY r.name_key',
            [self::MAX_DEPTH],
        );
        if (null === $rows) {
            return RootSizesFailure::DatabaseFailed;
        }
        $roots = [];
        foreach ($rows as $row) {
            $root = $this->nodeOf($row);
            if (null === $root) {
                return RootSizesFailure::DatabaseFailed;
            }
            $roots[] = new RootSize($root, (int) self::string($row, 'total'));
        }

        return $roots;
    }

    #[\NoDiscard]
    public function existingIds(array $ids): array|ExistingIdsFailure
    {
        $existing = [];
        foreach (array_chunk($ids, 500) as $chunk) {
            $rows = $this->fetchAll('Node IDs not read', 'SELECT id FROM files_node WHERE id IN ('.implode(', ', array_fill(0, count($chunk), '?')).')', $chunk);
            if (null === $rows) {
                return ExistingIdsFailure::DatabaseFailed;
            }
            foreach ($rows as $row) {
                $existing[] = self::string($row, 'id');
            }
        }

        return $existing;
    }

    #[\NoDiscard]
    public function directoriesWithGrants(): array|DirectoriesWithGrantsFailure
    {
        $rows = $this->fetchAll(
            'Directories with grants not read',
            'SELECT n.id, n.parent_id, n.name, g.group_ref, g.level FROM files_node n
            LEFT JOIN files_grant g ON g.directory_id = n.id
            WHERE n.kind = \'directory\'',
        );
        if (null === $rows) {
            return DirectoriesWithGrantsFailure::DatabaseFailed;
        }
        $directories = [];
        $grants = [];
        foreach ($rows as $row) {
            $id = self::string($row, 'id');
            $parentId = $row['parent_id'] ?? null;
            if (null !== $parentId && !is_string($parentId)) {
                $this->logger->error('Node record corrupt', ['node' => $id]);

                return DirectoriesWithGrantsFailure::DatabaseFailed;
            }
            $directories[$id] ??= [$parentId, self::string($row, 'name')];
            $grants[$id] ??= [];
            if (null !== ($row['group_ref'] ?? null)) {
                $level = $this->levelOf($row);
                if (null === $level) {
                    return DirectoriesWithGrantsFailure::DatabaseFailed;
                }
                $grants[$id][self::string($row, 'group_ref')] = $level;
            }
        }
        $result = [];
        foreach ($directories as $id => [$parentId, $name]) {
            $result[] = new DirectoryWithGrants((string) $id, $parentId, $name, $grants[$id] ?? []);
        }

        return $result;
    }

    #[\NoDiscard]
    public function searchNodes(NodeSearch $search, NodeOrder $order, int $offset, int $limit): NodeSearchPage|SearchNodesFailure
    {
        $parameters = [];
        $where = self::searchConditions($search, $parameters);
        $orderParameters = [];
        $orderBy = self::orderBy($order, $orderParameters);
        $rows = $this->fetchAll(
            'Nodes not searched',
            'SELECT '.self::COLUMNS.' FROM files_node WHERE '.$where.' ORDER BY '.$orderBy.' LIMIT '.max(0, $limit).' OFFSET '.max(0, $offset),
            [...$parameters, ...$orderParameters],
        );
        if (null === $rows) {
            return SearchNodesFailure::DatabaseFailed;
        }
        $count = $this->fetchAll('Nodes not counted', 'SELECT COUNT(*) AS total FROM files_node WHERE '.$where, $parameters);
        if (null === $count) {
            return SearchNodesFailure::DatabaseFailed;
        }
        $nodes = [];
        foreach ($rows as $row) {
            $node = $this->nodeOf($row);
            if (null === $node) {
                return SearchNodesFailure::DatabaseFailed;
            }
            $nodes[] = $node;
        }

        return new NodeSearchPage($nodes, (int) self::string($count[0] ?? [], 'total'));
    }

    #[\NoDiscard]
    public function newestFileNames(NodeSearch $search, int $limit): array|NewestFileNamesFailure
    {
        $parameters = [];
        $where = self::searchConditions($search, $parameters);
        $rows = $this->fetchAll(
            'Newest names not read',
            'SELECT id, name FROM files_node WHERE '.$where.' ORDER BY updated_at DESC, id LIMIT '.max(0, $limit),
            $parameters,
        );
        if (null === $rows) {
            return NewestFileNamesFailure::DatabaseFailed;
        }
        $names = [];
        foreach ($rows as $row) {
            $names[self::string($row, 'id')] = self::string($row, 'name');
        }

        return $names;
    }

    #[\NoDiscard]
    public function authorRefs(): array|AuthorRefsFailure
    {
        $rows = $this->fetchAll('Authors not read', 'SELECT created_by AS ref FROM files_node UNION SELECT updated_by FROM files_node');
        if (null === $rows) {
            return AuthorRefsFailure::DatabaseFailed;
        }

        return array_values(array_unique(array_map(static fn (array $row): string => self::string($row, 'ref'), $rows)));
    }

    /**
     * Runs the work in a transaction, committed if it returns true and
     * rolled back otherwise. Inside an open transaction it becomes a
     * savepoint of that one (DBAL nests transactions with savepoints), so
     * the outer transaction decides what is committed.
     *
     * @param string           $action what failed, for the log, such as "Grants not replaced"
     * @param \Closure(): bool $work
     */
    private function transactionally(string $action, \Closure $work): bool
    {
        $connection = $this->persistence->connection();

        try {
            $connection->beginTransaction();
        } catch (DbalException $e) {
            $this->logger->error($action, ['exception' => $e]);

            return false;
        }

        try {
            if (!$work()) {
                $this->rollBack();

                return false;
            }
            $connection->commit();
        } catch (DbalException $e) {
            $this->logger->error($action, ['exception' => $e]);
            $this->rollBack();

            return false;
        }

        return true;
    }

    /**
     * Adds the entry to the activity log, inside the caller's transaction.
     *
     * @return bool false if the statement failed, which is logged
     */
    private function recordActivity(ActivityEntry $entry): bool
    {
        $detail = json_encode($entry->detail, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if (false === $detail) {
            throw new Unrecoverable('the detail of an activity entry holds only strings, integers, and maps of strings, which encode as JSON');
        }

        return $this->execute(
            'Activity not recorded',
            'INSERT INTO files_activity (id, occurred_at, user_ref, action, path, detail, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
                $entry->id,
                $entry->occurredAt->format(self::DATE_TIME),
                $entry->userRef,
                $entry->action->value,
                $entry->path,
                $detail,
                $entry->expiresAt->format(self::DATE_TIME),
            ],
        );
    }

    /**
     * The WHERE clause of a search, with its parameters appended. Every
     * value is a bound parameter.
     *
     * @param list<null|int|string> $parameters
     */
    private static function searchConditions(NodeSearch $search, array &$parameters): string
    {
        $conditions = [];
        if (null !== $search->parentIds) {
            $conditions[] = '((kind = \'file\' AND '.self::in('parent_id', $search->parentIds, $parameters)
                .') OR (kind = \'directory\' AND '.self::in('id', $search->directoryIds, $parameters).'))';
        }
        if (null !== $search->ids) {
            $conditions[] = self::in('id', $search->ids, $parameters);
        }
        if (null !== $search->kind) {
            $conditions[] = 'kind = ?';
            $parameters[] = $search->kind->value;
        }
        foreach ($search->words as $word) {
            $alternatives = [];
            foreach ($word->patterns as $pattern) {
                $alternatives[] = 'name LIKE ?';
                $parameters[] = $pattern;
            }
            if ([] !== $word->parentIds) {
                $alternatives[] = self::in('parent_id', $word->parentIds, $parameters);
            }
            $conditions[] = [] === $alternatives ? '1 = 0' : '('.implode(' OR ', $alternatives).')';
        }
        foreach ($search->names as $name) {
            $alternatives = [];
            foreach ($name->patterns as $pattern) {
                $alternatives[] = 'name LIKE ?';
                $parameters[] = $pattern;
            }
            $any = [] === $alternatives ? '1 = 0' : '('.implode(' OR ', $alternatives).')';
            $conditions[] = $name->negated ? 'NOT '.$any : $any;
        }
        foreach ($search->authors as $author) {
            $any = self::in(AuthorField::Creator === $author->field ? 'created_by' : 'updated_by', $author->userRefs, $parameters);
            $conditions[] = $author->negated ? 'NOT '.$any : $any;
        }
        foreach ($search->times as $time) {
            $column = TimeField::Created === $time->field ? 'created_at' : 'updated_at';
            if (null !== $time->from) {
                $conditions[] = $column.' >= ?';
                $parameters[] = $time->from->setTimezone(new \DateTimeZone('UTC'))->format(self::DATE_TIME);
            }
            if (null !== $time->before) {
                $conditions[] = $column.' < ?';
                $parameters[] = $time->before->setTimezone(new \DateTimeZone('UTC'))->format(self::DATE_TIME);
            }
        }

        return [] === $conditions ? '1 = 1' : implode(' AND ', $conditions);
    }

    /**
     * The ORDER BY clause of a search, with its parameters appended; the
     * ID breaks ties, so pages do not overlap.
     *
     * @param list<null|int|string> $parameters
     */
    private static function orderBy(NodeOrder $order, array &$parameters): string
    {
        $direction = $order->descending ? 'DESC' : 'ASC';
        $byName = 'name '.$direction;
        $directoriesFirst = 'CASE WHEN kind = \'directory\' THEN 0 ELSE 1 END';
        $sort = match ($order->field) {
            null => 'updated_at DESC',
            NodeSortField::Name => $directoriesFirst.', '.$byName,
            NodeSortField::Updated => 'updated_at '.$direction.', name',
            NodeSortField::Created => 'created_at '.$direction.', name',
            NodeSortField::Size => 'size IS NULL, size '.$direction.', name',
            NodeSortField::Changer => self::personRank('updated_by', $order->userRefsByName, $parameters).' '.$direction.', name',
            NodeSortField::Creator => self::personRank('created_by', $order->userRefsByName, $parameters).' '.$direction.', name',
        };

        return $sort.', id';
    }

    /**
     * The position of a node's person among the accounts ordered by name;
     * unknown accounts come after all of them.
     *
     * @param list<string>          $userRefs
     * @param list<null|int|string> $parameters
     */
    private static function personRank(string $column, array $userRefs, array &$parameters): string
    {
        if ([] === $userRefs) {
            return '0';
        }
        $cases = [];
        foreach ($userRefs as $rank => $ref) {
            $cases[] = 'WHEN ? THEN '.$rank;
            $parameters[] = $ref;
        }

        return 'CASE '.$column.' '.implode(' ', $cases).' ELSE '.count($userRefs).' END';
    }

    /**
     * `column IN (…)` with bound parameters, split into several lists for
     * very long ones; false for no values.
     *
     * @param list<string>          $values
     * @param list<null|int|string> $parameters
     */
    private static function in(string $column, array $values, array &$parameters): string
    {
        if ([] === $values) {
            return '1 = 0';
        }
        $lists = [];
        foreach (array_chunk($values, self::IN_CHUNK) as $chunk) {
            $lists[] = $column.' IN ('.implode(', ', array_fill(0, count($chunk), '?')).')';
            array_push($parameters, ...$chunk);
        }

        return 1 === count($lists) ? $lists[0] : '('.implode(' OR ', $lists).')';
    }

    private function rollBack(): void
    {
        $connection = $this->persistence->connection();
        if (!$connection->isTransactionActive()) {
            return;
        }

        try {
            $connection->rollBack();
        } catch (DbalException $e) {
            $this->logger->error('Transaction not rolled back', ['exception' => $e]);
        }
    }

    /**
     * The node of a row, or null if a stored value does not parse, which
     * is logged.
     *
     * @param array<string, mixed> $row
     */
    private function nodeOf(array $row): ?Node
    {
        $kind = NodeKind::tryFrom(self::string($row, 'kind'));
        $createdAt = $this->dateTime($row, 'created_at');
        $updatedAt = $this->dateTime($row, 'updated_at');
        $parentId = $row['parent_id'] ?? null;
        $mediaType = $row['media_type'] ?? null;
        $size = $row['size'] ?? null;
        if (null === $kind || null === $createdAt || null === $updatedAt
            || (null !== $parentId && !is_string($parentId))
            || (null !== $mediaType && !is_string($mediaType))
            || (null !== $size && !is_numeric($size))) {
            $this->logger->error('Node record corrupt', ['node' => $row['id'] ?? null]);

            return null;
        }

        return new Node(
            self::string($row, 'id'),
            $parentId,
            $kind,
            NodeName::fromStored(self::string($row, 'name')),
            $mediaType,
            null === $size ? null : (int) $size,
            self::string($row, 'created_by'),
            $createdAt,
            self::string($row, 'updated_by'),
            $updatedAt,
        );
    }

    /**
     * The activity entry of a row, or null if a stored value does not
     * parse, which is logged.
     *
     * @param array<string, mixed> $row
     */
    private function activityOf(array $row): ?ActivityEntry
    {
        $action = ActivityAction::tryFrom(self::string($row, 'action'));
        $occurredAt = $this->dateTime($row, 'occurred_at');
        $expiresAt = $this->dateTime($row, 'expires_at');
        $userRef = $row['user_ref'] ?? null;
        $decoded = json_decode(self::string($row, 'detail'), true);
        $detail = [];
        foreach (is_array($decoded) ? $decoded : [] as $key => $value) {
            if (is_int($value) || is_string($value)) {
                $detail[(string) $key] = $value;
            } elseif (is_array($value)) {
                $map = [];
                foreach ($value as $mapKey => $mapValue) {
                    if (is_scalar($mapValue)) {
                        $map[(string) $mapKey] = (string) $mapValue;
                    }
                }
                $detail[(string) $key] = $map;
            }
        }
        if (null === $action || null === $occurredAt || null === $expiresAt || (null !== $userRef && !is_string($userRef)) || !is_array($decoded)) {
            $this->logger->error('Activity record corrupt', ['entry' => $row['id'] ?? null]);

            return null;
        }

        return new ActivityEntry(self::string($row, 'id'), $occurredAt, $userRef, $action, self::string($row, 'path'), $detail, $expiresAt);
    }

    /**
     * @param array<string, mixed> $row
     */
    private function levelOf(array $row): ?Level
    {
        $level = Level::tryFrom(self::string($row, 'level'));
        if (null === $level) {
            $this->logger->error('Grant record corrupt', ['group' => $row['group_ref'] ?? null]);
        }

        return $level;
    }

    /**
     * A DATETIME column as UTC time, or null if it does not parse, which
     * the caller logs.
     *
     * @param array<string, mixed> $row
     */
    private function dateTime(array $row, string $column): ?\DateTimeImmutable
    {
        $value = \DateTimeImmutable::createFromFormat('!'.self::DATE_TIME, self::string($row, $column), new \DateTimeZone('UTC'));

        return false === $value ? null : $value;
    }

    /**
     * A column the queries above select and the schema declares NOT NULL.
     *
     * @param array<string, mixed> $row
     */
    private static function string(array $row, string $column): string
    {
        $value = $row[$column] ?? null;
        if (!is_scalar($value)) {
            throw new Unrecoverable("the column {$column} of a selected row is a scalar value: the query selects it and the schema declares it NOT NULL");
        }

        return (string) $value;
    }

    /**
     * @param string                $action     what failed, for the log, such as "Grant not inserted"
     * @param list<null|int|string> $parameters
     *
     * @return bool false if the statement failed, which is logged
     */
    private function execute(string $action, string $sql, array $parameters): bool
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);
        if ($affected instanceof ExecuteStatementFailure) {
            $this->logger->error($action, ['failure' => $affected]);

            return false;
        }

        return true;
    }

    /**
     * @param string                $action     what failed, for the log, such as "Node not read"
     * @param list<null|int|string> $parameters
     *
     * @return null|list<array<string, mixed>> null if the query failed, which is logged
     */
    private function fetchAll(string $action, string $sql, array $parameters = []): ?array
    {
        $rows = $this->persistence->fetchAll($sql, $parameters);
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error($action, ['failure' => $rows]);

            return null;
        }

        return $rows;
    }
}
