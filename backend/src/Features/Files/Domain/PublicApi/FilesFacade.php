<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Files\Domain\Extensions\MaintenanceLock;
use Kcms\Features\Files\Domain\Extensions\NamesOfFailure;
use Kcms\Features\Files\Domain\Extensions\PersonNames;
use Kcms\Features\Files\Domain\Internal\Assembly\FilesAssembly;
use Kcms\Features\Files\Domain\Internal\CreateDirectoryNameTaken as ServiceCreateDirectoryNameTaken;
use Kcms\Features\Files\Domain\Internal\CreateDirectoryRefused as ServiceCreateDirectoryRefused;
use Kcms\Features\Files\Domain\Internal\DownloadFailure as ServiceDownloadFailure;
use Kcms\Features\Files\Domain\Internal\ListFailure as ServiceListFailure;
use Kcms\Features\Files\Domain\Internal\MediaTypes;
use Kcms\Features\Files\Domain\Internal\UploadNameTaken as ServiceUploadNameTaken;
use Kcms\Features\Files\Domain\Internal\UploadRefused as ServiceUploadRefused;
use Kcms\Features\Files\Domain\Model\ConflictChoice;
use Kcms\Features\Files\Domain\Model\Node;
use Psr\Log\LoggerInterface;

/**
 * The Dateiablage: directories and files that positions and statuses
 * share (PRD 009, ADR 040).
 *
 * Every logged-in principal may call it; what it may see and change
 * follows the grants of the directories, which PathAccess decides. Its
 * only catalog permission, files.manage, passes every check, and only it
 * creates roots. A node the principal may not read answers like a
 * missing one (ADR 039); an anonymous principal is denied, so the app
 * asks for a login.
 */
final class FilesFacade
{
    /** The name of an account the names port does not know. */
    private const string UNKNOWN_PERSON = 'Unbekannt';

    private ?FilesAssembly $assembly = null;

    /**
     * @param string $storageDirectory where the bytes of the files are kept, in persistent storage (ADR 019)
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly string $storageDirectory,
        private readonly PersonNames $personNames,
        private readonly MaintenanceLock $maintenanceLock,
    ) {}

    /**
     * The directory with the nodes in it that the principal may see, or for
     * null the roots it may read: all of them for a manager.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function list(?string $directoryId): ListFailure|ListingView
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            return new ListDenied(true);
        }
        $listing = $this->assembly()->nodes()->list($directoryId, $principal, $this->isManager());
        if ($listing instanceof ServiceListFailure) {
            return match ($listing) {
                ServiceListFailure::UnknownDirectory => ListRefused::UnknownDirectory,
                ServiceListFailure::DatabaseFailed => ListRefused::DatabaseFailed,
            };
        }
        $entries = $this->entries($listing->entries);
        if (null === $entries) {
            return ListRefused::DatabaseFailed;
        }
        $directory = null;
        if (null !== $listing->directory) {
            $node = $listing->directory->node();
            $directory = new DirectoryView(
                $node->id,
                $node->name->value(),
                array_map(static fn (Node $ancestor): CrumbView => new CrumbView($ancestor->id, $ancestor->name->value()), array_slice($listing->directory->nodes, 0, -1)),
                $listing->access->canWrite(),
            );
        }

        return new ListingView($directory, $entries);
    }

    /**
     * Creates a directory in the parent with a copy of its grants, or for
     * null a root without grants, which needs files.manage.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function createDirectory(?string $parentId, string $name): CreateDirectoryFailure|EntryView
    {
        $user = $this->security->principal()->user;
        if (null === $user) {
            return new CreateDirectoryDenied(true);
        }
        $directory = $this->assembly()->nodes()->createDirectory($parentId, $name, $this->security->principal(), $this->isManager(), $user->value);
        if (!$directory instanceof Node) {
            return match (true) {
                $directory instanceof ServiceCreateDirectoryNameTaken => new CreateDirectoryNameTaken($directory->existingId),
                $directory instanceof ServiceCreateDirectoryRefused => match ($directory) {
                    ServiceCreateDirectoryRefused::UnknownDirectory => CreateDirectoryRefused::UnknownDirectory,
                    ServiceCreateDirectoryRefused::NotPermitted => $this->createDirectoryDenied(),
                    ServiceCreateDirectoryRefused::InvalidName => CreateDirectoryRefused::InvalidName,
                    ServiceCreateDirectoryRefused::RandomnessFailed => CreateDirectoryRefused::RandomnessFailed,
                    ServiceCreateDirectoryRefused::DatabaseFailed => CreateDirectoryRefused::DatabaseFailed,
                },
            };
        }

        return $this->entries([$directory])[0] ?? CreateDirectoryRefused::DatabaseFailed;
    }

    /**
     * Stores an uploaded file in the directory, which needs write access
     * to it. The name is the client's; the media type comes from the
     * content. With OnConflict::Ask an existing name refuses the
     * upload with that node, KeepBoth numbers the new name, and Replace
     * overwrites an existing file in place and logs it, unless a backup
     * runs; a directory's name stays taken. Uploads are refused when less
     * than a margin of free space would remain.
     *
     * @param string $temporaryPath where the request stored the bytes; the file is moved away on success
     */
    #[Unprotected]
    #[\NoDiscard]
    public function upload(string $directoryId, string $clientName, string $temporaryPath, OnConflict $onConflict): EntryView|UploadFailure
    {
        $user = $this->security->principal()->user;
        if (null === $user) {
            return new UploadDenied(true);
        }
        $choice = match ($onConflict) {
            OnConflict::Ask => ConflictChoice::Ask,
            OnConflict::Replace => ConflictChoice::Replace,
            OnConflict::KeepBoth => ConflictChoice::KeepBoth,
        };
        $file = $this->assembly()->nodes()->upload($directoryId, $clientName, $temporaryPath, $choice, $this->security->principal(), $this->isManager(), $user->value);
        if (!$file instanceof Node) {
            return match (true) {
                $file instanceof ServiceUploadNameTaken => new UploadNameTaken($file->existingId),
                $file instanceof ServiceUploadRefused => match ($file) {
                    ServiceUploadRefused::UnknownDirectory => UploadRefused::UnknownDirectory,
                    ServiceUploadRefused::NotPermitted => $this->uploadDenied(),
                    ServiceUploadRefused::InvalidName => UploadRefused::InvalidName,
                    ServiceUploadRefused::MaintenanceInProgress => UploadRefused::MaintenanceInProgress,
                    ServiceUploadRefused::MaintenanceLockFailed => UploadRefused::MaintenanceLockFailed,
                    ServiceUploadRefused::InsufficientSpace => UploadRefused::InsufficientSpace,
                    ServiceUploadRefused::RandomnessFailed => UploadRefused::RandomnessFailed,
                    ServiceUploadRefused::StorageFailed => UploadRefused::StorageFailed,
                    ServiceUploadRefused::DatabaseFailed => UploadRefused::DatabaseFailed,
                },
            };
        }

        return $this->entries([$file])[0] ?? UploadRefused::DatabaseFailed;
    }

    /**
     * The file to deliver, if the principal may read it (ADR 041).
     */
    #[Unprotected]
    #[\NoDiscard]
    public function download(string $id): Download|DownloadFailure
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            return new DownloadDenied(true);
        }
        $nodes = $this->assembly()->nodes();
        $file = $nodes->download($id, $principal, $this->isManager());
        if ($file instanceof ServiceDownloadFailure) {
            return match ($file) {
                ServiceDownloadFailure::UnknownFile => DownloadRefused::UnknownFile,
                ServiceDownloadFailure::DatabaseFailed => DownloadRefused::DatabaseFailed,
            };
        }
        $mediaType = $file->mediaType ?? MediaTypes::UNKNOWN;

        return new Download(
            $nodes->bytesOf($file),
            $file->name->value(),
            $mediaType,
            MediaTypes::isInline($mediaType),
            // Replacing keeps the ID, so the change time and size tell versions apart.
            sprintf('%s-%s-%d', $file->id, $file->updatedAt->format('YmdHis'), $file->size ?? 0),
        );
    }

    /**
     * Whether the principal manages the Dateiablage: it then passes every
     * access check (ADR 040). Administrators hold every permission.
     */
    private function isManager(): bool
    {
        return $this->security->principal()->holds(FilesPermission::Manage);
    }

    /**
     * A write the principal may not make, logged like any denied
     * permission; a reader who may not write is no anonymous caller.
     */
    #[\NoDiscard]
    private function createDirectoryDenied(): CreateDirectoryDenied
    {
        $denied = $this->security->require(FilesPermission::Manage);

        return new CreateDirectoryDenied(null !== $denied && $denied->principalIsAnonymous);
    }

    #[\NoDiscard]
    private function uploadDenied(): UploadDenied
    {
        $denied = $this->security->require(FilesPermission::Manage);

        return new UploadDenied(null !== $denied && $denied->principalIsAnonymous);
    }

    /**
     * The nodes as the list shows them, directories first, then files,
     * each by name, or null if the names of the people could not be read.
     *
     * @param list<Node> $nodes
     *
     * @return null|list<EntryView>
     */
    private function entries(array $nodes): ?array
    {
        $names = $this->personNames->namesOf(array_values(array_unique(array_map(static fn (Node $node): string => $node->updatedBy, $nodes))));
        if ($names instanceof NamesOfFailure) {
            $this->logger->error('Names of the people who changed files not read', ['failure' => $names]);

            return null;
        }
        usort($nodes, static fn (Node $a, Node $b): int => [$a->isDirectory() ? 0 : 1, mb_strtolower($a->name->value())] <=> [$b->isDirectory() ? 0 : 1, mb_strtolower($b->name->value())]);

        return array_map(
            static fn (Node $node): EntryView => new EntryView(
                $node->id,
                $node->kind->value,
                $node->name->value(),
                $node->mediaType,
                $node->size,
                $node->updatedAt,
                $names[$node->updatedBy] ?? self::UNKNOWN_PERSON,
            ),
            $nodes,
        );
    }

    private function assembly(): FilesAssembly
    {
        return $this->assembly ??= new FilesAssembly($this->persistence, $this->clock, $this->logger, $this->storageDirectory, $this->maintenanceLock);
    }
}
