<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Features\Files\Domain\Extensions\MaintenanceLock;
use Kcms\Features\Files\Domain\Extensions\MaintenanceLockFailure;
use Kcms\Features\Files\Domain\Model\Access;
use Kcms\Features\Files\Domain\Model\ActivityAction;
use Kcms\Features\Files\Domain\Model\ActivityEntry;
use Kcms\Features\Files\Domain\Model\ConflictChoice;
use Kcms\Features\Files\Domain\Model\Grant;
use Kcms\Features\Files\Domain\Model\Node;
use Kcms\Features\Files\Domain\Model\NodeKind;
use Kcms\Features\Files\Domain\Model\NodeName;
use Kcms\Features\Files\Domain\Model\NodePath;
use Kcms\Features\Files\Domain\Model\ParseNodeNameFailure;
use Kcms\Features\Files\Domain\Model\PathStep;
use Kcms\Features\Files\Domain\Ports\ActivityRetentionFailure;
use Kcms\Features\Files\Domain\Ports\ChildByKeyFailure;
use Kcms\Features\Files\Domain\Ports\ChildrenFailure;
use Kcms\Features\Files\Domain\Ports\FileBytes;
use Kcms\Features\Files\Domain\Ports\GrantsOfFailure;
use Kcms\Features\Files\Domain\Ports\InsertNodeFailure;
use Kcms\Features\Files\Domain\Ports\NodeStore;
use Kcms\Features\Files\Domain\Ports\PathFailure;
use Psr\Log\LoggerInterface;

/**
 * Browsing, creating directories, uploading, replacing, and downloading
 * in the Dateiablage (PRD 009, ADR 040). Every operation asks PathAccess with
 * the grants along the node's path; what the principal may not read
 * answers like a missing node (ADR 039).
 */
final readonly class NodeService
{
    /**
     * The free space an upload must leave: uploads are refused below it,
     * so the database, the log, and backups still find room.
     */
    public const int FREE_SPACE_MARGIN = 100 * 1024 * 1024;

    /** The highest number keepBoth tries before it gives up: "Haushalt (999).xlsx". */
    private const int MAX_NUMBER = 999;

    public function __construct(
        private NodeStore $store,
        private FileBytes $bytes,
        private MaintenanceLock $maintenance,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    /**
     * The nodes of the directory the principal may see, or for null the
     * roots it may read.
     */
    #[\NoDiscard]
    public function list(?string $directoryId, Principal $principal, bool $isManager): ListFailure|Listing
    {
        $directory = null;
        $steps = [];
        $access = PathAccess::evaluate([], $principal, $isManager);
        if (null !== $directoryId) {
            $directory = $this->store->path($directoryId);
            if ($directory instanceof PathFailure) {
                return match ($directory) {
                    PathFailure::NotFound => ListFailure::UnknownDirectory,
                    PathFailure::DatabaseFailed => ListFailure::DatabaseFailed,
                };
            }
            $access = self::directoryAccess($directory, $principal, $isManager);
            if (!$access->canRead()) {
                return ListFailure::UnknownDirectory;
            }
            $steps = $directory->steps();
        }
        $children = $this->store->children($directoryId);
        if ($children instanceof ChildrenFailure) {
            return ListFailure::DatabaseFailed;
        }
        $directories = array_values(array_filter($children, static fn (Node $child): bool => $child->isDirectory()));
        $grants = $this->store->grantsOf(array_map(static fn (Node $child): string => $child->id, $directories));
        if ($grants instanceof GrantsOfFailure) {
            return ListFailure::DatabaseFailed;
        }
        $visible = array_values(array_filter(
            $children,
            static fn (Node $child): bool => !$child->isDirectory()
                || PathAccess::evaluate([...$steps, new PathStep($child->id, $grants[$child->id] ?? [])], $principal, $isManager)->canRead(),
        ));

        return new Listing($directory, $access, $visible);
    }

    /**
     * The node with these names from its root down, if the principal may
     * read it. A name that no node can have is not found either.
     *
     * @param non-empty-list<string> $names
     */
    #[\NoDiscard]
    public function nodeAt(array $names, Principal $principal, bool $isManager): Node|NodeAtFailure
    {
        $id = null;
        foreach ($names as $name) {
            $parsed = NodeName::parse($name);
            if ($parsed instanceof ParseNodeNameFailure) {
                return NodeAtFailure::UnknownEntry;
            }
            $node = $this->store->childByKey($id, $parsed->key());
            if ($node instanceof ChildByKeyFailure) {
                return match ($node) {
                    ChildByKeyFailure::NotFound => NodeAtFailure::UnknownEntry,
                    ChildByKeyFailure::DatabaseFailed => NodeAtFailure::DatabaseFailed,
                };
            }
            $id = $node->id;
        }
        $path = $this->store->path($id);
        if ($path instanceof PathFailure) {
            return match ($path) {
                PathFailure::NotFound => NodeAtFailure::UnknownEntry,
                PathFailure::DatabaseFailed => NodeAtFailure::DatabaseFailed,
            };
        }

        return PathAccess::evaluate($path->steps(), $principal, $isManager)->canRead() ? $path->node() : NodeAtFailure::UnknownEntry;
    }

    /**
     * Creates a directory in the parent, or a root for null, which only
     * managers may. A new directory starts with a copy of its parent's
     * grants; a new root starts without grants (ADR 040).
     */
    #[\NoDiscard]
    public function createDirectory(?string $parentId, string $name, Principal $principal, bool $isManager, string $userRef): CreateDirectoryFailure|Node
    {
        $parsed = NodeName::parse($name);
        if ($parsed instanceof ParseNodeNameFailure) {
            return CreateDirectoryRefused::InvalidName;
        }
        $grants = [];
        if (null === $parentId) {
            if (!PathAccess::evaluate([], $principal, $isManager)->canWrite()) {
                return CreateDirectoryRefused::NotPermitted;
            }
        } else {
            $parent = $this->store->path($parentId);
            if ($parent instanceof PathFailure) {
                return match ($parent) {
                    PathFailure::NotFound => CreateDirectoryRefused::UnknownDirectory,
                    PathFailure::DatabaseFailed => CreateDirectoryRefused::DatabaseFailed,
                };
            }
            $access = self::directoryAccess($parent, $principal, $isManager);
            if (!$access->canWrite()) {
                return $access->canRead() ? CreateDirectoryRefused::NotPermitted : CreateDirectoryRefused::UnknownDirectory;
            }
            foreach ($parent->grants[$parentId] ?? [] as $groupRef => $level) {
                $grants[] = new Grant($groupRef, $level);
            }
        }
        $existing = $this->store->childByKey($parentId, $parsed->key());
        if (ChildByKeyFailure::NotFound !== $existing) {
            return $existing instanceof Node ? new CreateDirectoryNameTaken($existing->id) : CreateDirectoryRefused::DatabaseFailed;
        }
        $id = Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return CreateDirectoryRefused::RandomnessFailed;
        }
        $now = $this->clock->now();
        $directory = new Node($id, $parentId, NodeKind::Directory, $parsed, null, null, $userRef, $now, $userRef, $now);
        $inserted = $this->store->insert($directory, $grants);

        if (InsertNodeFailure::NameTaken === $inserted) {
            // Another request took the name since the check above.
            $existing = $this->store->childByKey($parentId, $parsed->key());

            return $existing instanceof Node ? new CreateDirectoryNameTaken($existing->id) : CreateDirectoryRefused::DatabaseFailed;
        }

        return null === $inserted ? $directory : CreateDirectoryRefused::DatabaseFailed;
    }

    /**
     * Stores an uploaded file in the directory under the client's name.
     * Its media type comes from the content. With ConflictChoice::Ask an
     * existing name refuses the upload with the existing node;
     * ConflictChoice::KeepBoth numbers the new name; ConflictChoice::Replace
     * overwrites an existing file in place, which the maintenance lock
     * may refuse. A directory is never replaced: its name stays taken.
     */
    #[\NoDiscard]
    public function upload(string $directoryId, string $clientName, string $temporaryPath, ConflictChoice $onConflict, Principal $principal, bool $isManager, string $userRef): Node|UploadFailure
    {
        $name = NodeName::parse($clientName);
        if ($name instanceof ParseNodeNameFailure) {
            return UploadRefused::InvalidName;
        }
        $directory = $this->store->path($directoryId);
        if ($directory instanceof PathFailure) {
            return match ($directory) {
                PathFailure::NotFound => UploadRefused::UnknownDirectory,
                PathFailure::DatabaseFailed => UploadRefused::DatabaseFailed,
            };
        }
        $access = self::directoryAccess($directory, $principal, $isManager);
        if (!$access->canWrite()) {
            return $access->canRead() ? UploadRefused::NotPermitted : UploadRefused::UnknownDirectory;
        }
        clearstatcache(true, $temporaryPath);
        $size = @filesize($temporaryPath);
        if (false === $size) {
            $this->logger->error('Uploaded file not readable');

            return UploadRefused::StorageFailed;
        }
        $free = $this->bytes->freeBytes();
        if (null !== $free && $free < $size + self::FREE_SPACE_MARGIN) {
            $this->logger->warning('Upload refused for lack of space', ['free' => $free, 'size' => $size]);

            return UploadRefused::InsufficientSpace;
        }
        if (ConflictChoice::Replace === $onConflict) {
            $existing = $this->store->childByKey($directoryId, $name->key());
            if ($existing instanceof Node) {
                // A file never replaces a directory (ADR 040).
                return $existing->isDirectory() ? new UploadNameTaken($existing->id) : $this->replace($existing, $directory, $temporaryPath, $size, $userRef);
            }
            if (ChildByKeyFailure::NotFound !== $existing) {
                return UploadRefused::DatabaseFailed;
            }
        }
        $name = $this->freeName($directoryId, $name, $onConflict);
        if (!$name instanceof NodeName) {
            return $name;
        }
        $id = Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return UploadRefused::RandomnessFailed;
        }
        $mediaType = MediaTypes::detect($temporaryPath);
        if (null !== $this->bytes->store($id, $temporaryPath)) {
            return UploadRefused::StorageFailed;
        }
        $now = $this->clock->now();
        $file = new Node($id, $directoryId, NodeKind::File, $name, $mediaType, $size, $userRef, $now, $userRef, $now);
        $inserted = $this->store->insert($file);
        if (null === $inserted) {
            return $file;
        }
        // Without its row the stored file is an orphan, which the sweep
        // removes if deleting it fails here.
        if (null !== $this->bytes->delete($id)) {
            $this->logger->warning('Bytes of a refused upload left for the sweep', ['node' => $id]);
        }
        if (InsertNodeFailure::NameTaken === $inserted) {
            // Another request took the name since the check above.
            $existing = $this->store->childByKey($directoryId, $name->key());

            return $existing instanceof Node ? new UploadNameTaken($existing->id) : UploadRefused::DatabaseFailed;
        }

        return UploadRefused::DatabaseFailed;
    }

    /**
     * The file with its path, if the principal may read it.
     */
    #[\NoDiscard]
    public function download(string $id, Principal $principal, bool $isManager): DownloadFailure|Node
    {
        $path = $this->store->path($id);
        if ($path instanceof PathFailure) {
            return match ($path) {
                PathFailure::NotFound => DownloadFailure::UnknownFile,
                PathFailure::DatabaseFailed => DownloadFailure::DatabaseFailed,
            };
        }
        $file = $path->node();
        if ($file->isDirectory() || !PathAccess::evaluate($path->steps(), $principal, $isManager)->canRead()) {
            return DownloadFailure::UnknownFile;
        }

        return $file;
    }

    /**
     * Where the bytes of a file are.
     */
    public function bytesOf(Node $file): string
    {
        return $this->bytes->path($file->id);
    }

    /**
     * The principal's access to a directory, or None if the node is a
     * file: it then answers like a missing directory.
     */
    private static function directoryAccess(NodePath $directory, Principal $principal, bool $isManager): Access
    {
        return $directory->node()->isDirectory() ? PathAccess::evaluate($directory->steps(), $principal, $isManager) : Access::None;
    }

    /**
     * Overwrites the bytes of the file in place under its ID and name, and
     * records the change with the file's path in the activity log. A
     * backup that runs copies files after its database dump, so replacing
     * waits for it (ADR 020).
     */
    #[\NoDiscard]
    private function replace(Node $existing, NodePath $directory, string $temporaryPath, int $size, string $userRef): Node|UploadFailure
    {
        $locked = $this->maintenance->isLocked();
        if ($locked instanceof MaintenanceLockFailure) {
            return UploadRefused::MaintenanceLockFailed;
        }
        if ($locked) {
            return UploadRefused::MaintenanceInProgress;
        }
        $retention = $this->store->activityRetentionMonths();
        if ($retention instanceof ActivityRetentionFailure) {
            return UploadRefused::DatabaseFailed;
        }
        $activityId = Uuid::generate();
        if ($activityId instanceof GenerateUuidFailure) {
            return UploadRefused::RandomnessFailed;
        }
        $mediaType = MediaTypes::detect($temporaryPath);
        $now = $this->clock->now();
        $file = new Node($existing->id, $existing->parentId, NodeKind::File, $existing->name, $mediaType, $size, $existing->createdBy, $existing->createdAt, $userRef, $now);
        $path = implode('/', ['', ...array_map(static fn (Node $node): string => $node->name->value(), $directory->nodes), $existing->name->value()]);
        $activity = new ActivityEntry(
            $activityId,
            $now,
            $userRef,
            ActivityAction::Replace,
            $path,
            ['id' => $existing->id, 'previousSize' => $existing->size ?? 0, 'size' => $size],
            // The day overflows into the next month like "+N months" does.
            $now->setDate((int) $now->format('Y'), (int) $now->format('n') + $retention, (int) $now->format('j')),
        );
        if (null !== $this->bytes->store($existing->id, $temporaryPath)) {
            return UploadRefused::StorageFailed;
        }
        if (null !== $this->store->update($file, $activity)) {
            // The new bytes are in place; only the size, media type, and change time are stale.
            $this->logger->error('Replaced file left with its previous record', ['node' => $existing->id]);

            return UploadRefused::DatabaseFailed;
        }

        return $file;
    }

    /**
     * The name a new file gets: the client's own if it is free, otherwise
     * as the conflict choice says.
     */
    #[\NoDiscard]
    private function freeName(string $directoryId, NodeName $name, ConflictChoice $onConflict): NodeName|UploadFailure
    {
        $existing = $this->store->childByKey($directoryId, $name->key());
        if (!$existing instanceof Node) {
            return ChildByKeyFailure::NotFound === $existing ? $name : UploadRefused::DatabaseFailed;
        }

        return match ($onConflict) {
            // Replace arrives here only if the name was taken since its own check.
            ConflictChoice::Ask, ConflictChoice::Replace => new UploadNameTaken($existing->id),
            ConflictChoice::KeepBoth => $this->numberedName($directoryId, $name, $existing),
        };
    }

    /**
     * The first free numbered name, from "(2)" on.
     */
    #[\NoDiscard]
    private function numberedName(string $directoryId, NodeName $name, Node $existing): NodeName|UploadFailure
    {
        for ($number = 2; $number <= self::MAX_NUMBER; ++$number) {
            $numbered = $name->numbered($number);
            $taken = $this->store->childByKey($directoryId, $numbered->key());
            if (!$taken instanceof Node) {
                return ChildByKeyFailure::NotFound === $taken ? $numbered : UploadRefused::DatabaseFailed;
            }
        }

        return new UploadNameTaken($existing->id);
    }
}
