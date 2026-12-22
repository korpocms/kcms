<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Security\PublicApi\DescribeGroupsFailure;
use Kcms\Core\Security\PublicApi\DirectoryGroup;
use Kcms\Core\Security\PublicApi\GroupDirectory;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Features\Files\Domain\Extensions\MaintenanceLock;
use Kcms\Features\Files\Domain\Extensions\MaintenanceLockFailure;
use Kcms\Features\Files\Domain\Model\ActivityAction;
use Kcms\Features\Files\Domain\Model\ConflictChoice;
use Kcms\Features\Files\Domain\Model\Node;
use Kcms\Features\Files\Domain\Model\NodeName;
use Kcms\Features\Files\Domain\Model\NodePath;
use Kcms\Features\Files\Domain\Model\ParseNodeNameFailure;
use Kcms\Features\Files\Domain\Model\PathStep;
use Kcms\Features\Files\Domain\Model\SubtreeNode;
use Kcms\Features\Files\Domain\Ports\ChildByKeyFailure;
use Kcms\Features\Files\Domain\Ports\FileBytes;
use Kcms\Features\Files\Domain\Ports\NodeStore;
use Kcms\Features\Files\Domain\Ports\PathFailure;
use Kcms\Features\Files\Domain\Ports\SubtreeFailure;
use Kcms\Features\Files\Domain\Ports\UpdateNodeFailure;
use Psr\Log\LoggerInterface;

/**
 * Renaming, moving, and deleting directories and files (PRD 009,
 * ADR 040). Changing an item needs read on its path and write on the
 * directory it is in; a root needs files.manage. Moving also needs write
 * on the target. What the principal may not read answers like a missing
 * item (ADR 039).
 */
final readonly class ChangeService
{
    /** The highest number keepBoth tries before it gives up: "Haushalt (999).xlsx". */
    private const int MAX_NUMBER = 999;

    public function __construct(
        private NodeStore $store,
        private FileBytes $bytes,
        private MaintenanceLock $maintenance,
        private ActivityService $activity,
        private GroupDirectory $groups,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    /**
     * Gives the item a new name in its directory. Renames are not logged.
     */
    #[\NoDiscard]
    public function rename(string $id, string $name, Principal $principal, bool $isManager, string $userRef): Node|RenameFailure
    {
        $path = $this->changeable($id, $principal, $isManager);
        if (!$path instanceof NodePath) {
            return match ($path) {
                RenameFailure::UnknownEntry => RenameFailure::UnknownEntry,
                RenameFailure::NotPermitted => RenameFailure::NotPermitted,
                default => RenameFailure::DatabaseFailed,
            };
        }
        $parsed = NodeName::parse($name);
        if ($parsed instanceof ParseNodeNameFailure) {
            return RenameFailure::InvalidName;
        }
        $node = $path->node();
        if ($parsed->value() === $node->name->value()) {
            return $node;
        }
        $existing = $this->store->childByKey($node->parentId, $parsed->key());
        if ($existing instanceof Node && $existing->id !== $node->id) {
            return RenameFailure::NameTaken;
        }
        if ($existing instanceof ChildByKeyFailure && ChildByKeyFailure::NotFound !== $existing) {
            return RenameFailure::DatabaseFailed;
        }
        $renamed = new Node($node->id, $node->parentId, $node->kind, $parsed, $node->mediaType, $node->size, $node->createdBy, $node->createdAt, $userRef, $this->clock->now());

        return match ($this->store->update($renamed)) {
            null => $renamed,
            UpdateNodeFailure::NameTaken => RenameFailure::NameTaken,
            UpdateNodeFailure::DatabaseFailed => RenameFailure::DatabaseFailed,
        };
    }

    /**
     * Who would gain and who would lose read access to the moved items,
     * and which of their names the target holds. A group reads an item
     * if it has a grant on every directory of the item's path.
     *
     * @param list<string> $ids
     */
    #[\NoDiscard]
    public function previewMove(array $ids, string $targetId, Principal $principal, bool $isManager): MovePreview|PreviewMoveFailure
    {
        $plan = $this->movePlan($ids, $targetId, $principal, $isManager);
        if ($plan instanceof MoveFailure) {
            return match ($plan) {
                MoveFailure::UnknownEntry => PreviewMoveFailure::UnknownEntry,
                MoveFailure::NotPermitted => PreviewMoveFailure::NotPermitted,
                MoveFailure::IntoOwnSubtree => PreviewMoveFailure::IntoOwnSubtree,
                default => PreviewMoveFailure::DatabaseFailed,
            };
        }
        [$items, $target] = $plan;
        $targetSteps = $target->steps();
        $gains = [];
        $loses = [];
        $conflicts = [];
        foreach ($items as $item) {
            $node = $item->node();
            $before = self::readers($item->steps());
            $after = self::readers($node->isDirectory() ? [...$targetSteps, new PathStep($node->id, $item->grants[$node->id] ?? [])] : $targetSteps);
            $gains += array_diff_key($after, $before);
            $loses += array_diff_key($before, $after);
            $existing = $this->store->childByKey($target->node()->id, $node->name->key());
            if ($existing instanceof Node && $existing->id !== $node->id) {
                $conflicts[] = $node->name->value();
            } elseif (ChildByKeyFailure::DatabaseFailed === $existing) {
                return PreviewMoveFailure::DatabaseFailed;
            }
        }
        $refs = array_map(strval(...), array_keys($gains + $loses));
        $groups = [] === $refs ? [] : $this->groups->describe($refs);
        if ($groups instanceof DescribeGroupsFailure) {
            return PreviewMoveFailure::GroupsFailed;
        }

        return new MovePreview(self::named($gains, $groups), self::named($loses, $groups), $conflicts);
    }

    /**
     * Moves the items into the target, each recorded in the activity log
     * with its old and new path. With Ask, a name the target holds
     * refuses the whole move before anything changes; KeepBoth numbers
     * the moved name; Replace deletes the target's file of that name,
     * which the maintenance lock may refuse, and never a directory.
     *
     * @param list<string> $ids
     *
     * @return list<Node>|MoveFailure the moved nodes
     */
    #[\NoDiscard]
    public function move(array $ids, string $targetId, ConflictChoice $onConflict, Principal $principal, bool $isManager, string $userRef): array|MoveFailure
    {
        $plan = $this->movePlan($ids, $targetId, $principal, $isManager);
        if ($plan instanceof MoveFailure) {
            return $plan;
        }
        [$items, $target] = $plan;
        $targetId = $target->node()->id;
        // First decide every name, so a refused name changes nothing.
        $moves = [];
        $taken = [];
        foreach ($items as $item) {
            $node = $item->node();
            $name = $node->name;
            $replaced = null;
            $existing = $this->store->childByKey($targetId, $name->key());
            if ($existing instanceof ChildByKeyFailure && ChildByKeyFailure::NotFound !== $existing) {
                return MoveFailure::DatabaseFailed;
            }
            if (($existing instanceof Node && $existing->id !== $node->id) || isset($taken[$name->key()])) {
                $choice = match ($onConflict) {
                    ConflictChoice::Ask => MoveFailure::NameTaken,
                    // A directory is never replaced, nor replaced by one (ADR 040).
                    ConflictChoice::Replace => $existing instanceof Node && !$existing->isDirectory() && !$node->isDirectory() && !isset($taken[$name->key()]) ? $existing : MoveFailure::NameTaken,
                    ConflictChoice::KeepBoth => $this->numberedName($targetId, $name, $taken),
                };
                if ($choice instanceof MoveFailure) {
                    return $choice;
                }
                if ($choice instanceof Node) {
                    $replaced = $choice;
                } else {
                    $name = $choice;
                }
            }
            $taken[$name->key()] = true;
            $moves[] = [$item, $name, $replaced];
        }
        if ([] !== array_filter($moves, static fn (array $move): bool => null !== $move[2])) {
            $locked = $this->maintenance->isLocked();
            if ($locked instanceof MaintenanceLockFailure) {
                return MoveFailure::MaintenanceLockFailed;
            }
            if ($locked) {
                return MoveFailure::MaintenanceInProgress;
            }
        }
        $now = $this->clock->now();
        $moved = [];
        foreach ($moves as [$item, $name, $replaced]) {
            $node = $item->node();
            $to = $target->label().'/'.$name->value();
            $entries = $this->activity->entries(ActivityAction::Move, [[
                'path' => $item->label(),
                'detail' => null === $replaced ? ['id' => $node->id, 'to' => $to] : ['id' => $node->id, 'to' => $to, 'replaced' => $replaced->id],
            ]], $userRef);
            if (!is_array($entries)) {
                return match ($entries) {
                    ActivityEntryFailure::RandomnessFailed => MoveFailure::RandomnessFailed,
                    ActivityEntryFailure::DatabaseFailed => MoveFailure::DatabaseFailed,
                };
            }
            $node = new Node($node->id, $targetId, $node->kind, $name, $node->mediaType, $node->size, $node->createdBy, $node->createdAt, $userRef, $now);
            $updated = $this->store->update($node, $entries[0] ?? null, $replaced?->id);
            if (null !== $updated) {
                // Items moved before stay moved, as their log entries say.
                return UpdateNodeFailure::NameTaken === $updated ? MoveFailure::NameTaken : MoveFailure::DatabaseFailed;
            }
            if (null !== $replaced && null !== $this->bytes->delete($replaced->id)) {
                $this->logger->warning('Bytes of a replaced file left for the sweep', ['node' => $replaced->id]);
            }
            $moved[] = $node;
        }

        return $moved;
    }

    /**
     * How many files and directories deleting the items would remove,
     * the whole subtrees counted.
     *
     * @param list<string> $ids
     */
    #[\NoDiscard]
    public function previewDelete(array $ids, Principal $principal, bool $isManager): DeletePreview|PreviewDeleteFailure
    {
        $subtree = $this->deletable($ids, $principal, $isManager);
        if ($subtree instanceof DeleteFailure) {
            return match ($subtree) {
                DeleteFailure::UnknownEntry => PreviewDeleteFailure::UnknownEntry,
                DeleteFailure::NotPermitted => PreviewDeleteFailure::NotPermitted,
                default => PreviewDeleteFailure::DatabaseFailed,
            };
        }
        $nodes = self::unique($subtree);
        $files = count(array_filter($nodes, static fn (SubtreeNode $node): bool => !$node->node->isDirectory()));

        return new DeletePreview($files, count($nodes) - $files);
    }

    /**
     * Deletes the items with everything below them, permanently. One
     * transaction records an activity entry per item with the counts of
     * its subtree and deletes the rows deepest first; the bytes are
     * deleted after the commit, and what fails is left for the sweep.
     * A running backup refuses it (ADR 020).
     *
     * @param list<string> $ids
     *
     * @return DeleteFailure|int the directories and files deleted
     */
    #[\NoDiscard]
    public function delete(array $ids, Principal $principal, bool $isManager, string $userRef): DeleteFailure|int
    {
        $locked = $this->maintenance->isLocked();
        if ($locked instanceof MaintenanceLockFailure) {
            return DeleteFailure::MaintenanceLockFailed;
        }
        if ($locked) {
            return DeleteFailure::MaintenanceInProgress;
        }
        $paths = [];
        foreach (array_values(array_unique($ids)) as $id) {
            $path = $this->changeable($id, $principal, $isManager);
            if (!$path instanceof NodePath) {
                return self::deleteFailure($path);
            }
            $paths[$id] = $path;
        }
        $subtree = $this->store->subtree(array_keys($paths));
        if ($subtree instanceof SubtreeFailure) {
            return DeleteFailure::DatabaseFailed;
        }
        $changes = [];
        foreach ($paths as $id => $path) {
            $own = array_filter($subtree, static fn (SubtreeNode $node): bool => $node->startId === $id);
            $files = count(array_filter($own, static fn (SubtreeNode $node): bool => !$node->node->isDirectory()));
            $changes[] = ['path' => $path->label(), 'detail' => ['id' => $id, 'files' => $files, 'directories' => count($own) - $files]];
        }
        $entries = $this->activity->entries(ActivityAction::Delete, $changes, $userRef);
        if (!is_array($entries)) {
            return match ($entries) {
                ActivityEntryFailure::RandomnessFailed => DeleteFailure::RandomnessFailed,
                ActivityEntryFailure::DatabaseFailed => DeleteFailure::DatabaseFailed,
            };
        }
        $nodes = self::unique($subtree);
        $levels = [];
        foreach ($nodes as $node) {
            $levels[$node->depth][] = $node->node->id;
        }
        krsort($levels);
        if (null !== $this->store->deleteNodes(array_values($levels), $entries)) {
            return DeleteFailure::DatabaseFailed;
        }
        foreach ($nodes as $node) {
            if (!$node->node->isDirectory() && null !== $this->bytes->delete($node->node->id)) {
                $this->logger->warning('Bytes of a deleted file left for the sweep', ['node' => $node->node->id]);
            }
        }

        return count($nodes);
    }

    /**
     * The item's path, if the principal may change the item: read on
     * its path and write on the directory it is in.
     */
    #[\NoDiscard]
    private function changeable(string $id, Principal $principal, bool $isManager): NodePath|RenameFailure
    {
        $path = $this->store->path($id);
        if ($path instanceof PathFailure) {
            return match ($path) {
                PathFailure::NotFound => RenameFailure::UnknownEntry,
                PathFailure::DatabaseFailed => RenameFailure::DatabaseFailed,
            };
        }
        if (!PathAccess::evaluate($path->steps(), $principal, $isManager)->canRead()) {
            return RenameFailure::UnknownEntry;
        }

        return PathAccess::evaluate($path->parentSteps(), $principal, $isManager)->canWrite() ? $path : RenameFailure::NotPermitted;
    }

    /**
     * The paths of the items to move and of the target, if the principal
     * may move them there and no directory would move below itself.
     *
     * @param list<string> $ids
     *
     * @return array{list<NodePath>, NodePath}|MoveFailure
     */
    #[\NoDiscard]
    private function movePlan(array $ids, string $targetId, Principal $principal, bool $isManager): array|MoveFailure
    {
        $target = $this->store->path($targetId);
        if ($target instanceof PathFailure) {
            return PathFailure::NotFound === $target ? MoveFailure::UnknownEntry : MoveFailure::DatabaseFailed;
        }
        $access = $target->node()->isDirectory() ? PathAccess::evaluate($target->steps(), $principal, $isManager) : null;
        if (null === $access || !$access->canRead()) {
            return MoveFailure::UnknownEntry;
        }
        $items = [];
        foreach (array_values(array_unique($ids)) as $id) {
            $path = $this->changeable($id, $principal, $isManager);
            if (!$path instanceof NodePath) {
                return match ($path) {
                    RenameFailure::UnknownEntry => MoveFailure::UnknownEntry,
                    RenameFailure::NotPermitted => MoveFailure::NotPermitted,
                    default => MoveFailure::DatabaseFailed,
                };
            }
            foreach ($target->nodes as $ancestor) {
                if ($ancestor->id === $id) {
                    return MoveFailure::IntoOwnSubtree;
                }
            }
            $items[] = $path;
        }

        return $access->canWrite() ? [$items, $target] : MoveFailure::NotPermitted;
    }

    /**
     * The subtrees of the items, if the principal may delete them.
     *
     * @param list<string> $ids
     *
     * @return DeleteFailure|list<SubtreeNode>
     */
    #[\NoDiscard]
    private function deletable(array $ids, Principal $principal, bool $isManager): array|DeleteFailure
    {
        $ids = array_values(array_unique($ids));
        foreach ($ids as $id) {
            $path = $this->changeable($id, $principal, $isManager);
            if (!$path instanceof NodePath) {
                return self::deleteFailure($path);
            }
        }
        $subtree = $this->store->subtree($ids);

        return $subtree instanceof SubtreeFailure ? DeleteFailure::DatabaseFailed : $subtree;
    }

    #[\NoDiscard]
    private static function deleteFailure(RenameFailure $failure): DeleteFailure
    {
        return match ($failure) {
            RenameFailure::UnknownEntry => DeleteFailure::UnknownEntry,
            RenameFailure::NotPermitted => DeleteFailure::NotPermitted,
            default => DeleteFailure::DatabaseFailed,
        };
    }

    /**
     * Every node once, at its greatest depth: an item selected inside
     * another selected item is reached twice, and must go before the
     * directories above it.
     *
     * @param list<SubtreeNode> $subtree
     *
     * @return array<string, SubtreeNode> by node ID
     */
    private static function unique(array $subtree): array
    {
        $nodes = [];
        foreach ($subtree as $node) {
            if (!isset($nodes[$node->node->id]) || $nodes[$node->node->id]->depth < $node->depth) {
                $nodes[$node->node->id] = $node;
            }
        }

        return $nodes;
    }

    /**
     * The first free numbered name in the target, from "(2)" on, also
     * free of the names the same move gives earlier items.
     *
     * @param array<string, true> $taken
     */
    #[\NoDiscard]
    private function numberedName(string $targetId, NodeName $name, array $taken): MoveFailure|NodeName
    {
        for ($number = 2; $number <= self::MAX_NUMBER; ++$number) {
            $numbered = $name->numbered($number);
            if (isset($taken[$numbered->key()])) {
                continue;
            }
            $existing = $this->store->childByKey($targetId, $numbered->key());
            if (ChildByKeyFailure::NotFound === $existing) {
                return $numbered;
            }
            if (!$existing instanceof Node) {
                return MoveFailure::DatabaseFailed;
            }
        }

        return MoveFailure::NameTaken;
    }

    /**
     * The groups that read along the path: those with a grant on every
     * directory of it.
     *
     * @param list<PathStep> $steps
     *
     * @return array<string, true> by group reference
     */
    private static function readers(array $steps): array
    {
        $readers = null;
        foreach ($steps as $step) {
            $groups = array_fill_keys(array_map(strval(...), array_keys($step->grants)), true);
            $readers = null === $readers ? $groups : array_intersect_key($readers, $groups);
        }

        return $readers ?? [];
    }

    /**
     * The known groups among the references, by name; groups that no
     * longer exist are left out.
     *
     * @param array<string, true>           $refs
     * @param array<string, DirectoryGroup> $groups
     *
     * @return list<DirectoryGroup>
     */
    private static function named(array $refs, array $groups): array
    {
        $named = array_values(array_intersect_key($groups, $refs));
        usort($named, static fn (DirectoryGroup $a, DirectoryGroup $b): int => mb_strtolower($a->name) <=> mb_strtolower($b->name));

        return $named;
    }
}
