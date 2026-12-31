<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Scheduler\PublicApi\ExpiringTable;
use Kcms\Core\Scheduler\PublicApi\Job;
use Kcms\Core\Security\PublicApi\DescribeGroupsFailure;
use Kcms\Core\Security\PublicApi\DirectoryGroup;
use Kcms\Core\Security\PublicApi\GrantedObject;
use Kcms\Core\Security\PublicApi\GrantsOfFailure;
use Kcms\Core\Security\PublicApi\GroupDirectory;
use Kcms\Core\Security\PublicApi\GroupGrants;
use Kcms\Core\Security\PublicApi\RevokeAllFailure;
use Kcms\Core\Security\PublicApi\SearchGroupsFailure as CoreSearchGroupsFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Files\Domain\Extensions\MaintenanceLock;
use Kcms\Features\Files\Domain\Extensions\NamesOfFailure;
use Kcms\Features\Files\Domain\Extensions\PersonNames;
use Kcms\Features\Files\Domain\Internal\ActivityFailure as ServiceActivityFailure;
use Kcms\Features\Files\Domain\Internal\Assembly\FilesAssembly;
use Kcms\Features\Files\Domain\Internal\CreateDirectoryNameTaken as ServiceCreateDirectoryNameTaken;
use Kcms\Features\Files\Domain\Internal\CreateDirectoryRefused as ServiceCreateDirectoryRefused;
use Kcms\Features\Files\Domain\Internal\DayRange;
use Kcms\Features\Files\Domain\Internal\DeleteFailure as ServiceDeleteFailure;
use Kcms\Features\Files\Domain\Internal\DescribedGrant;
use Kcms\Features\Files\Domain\Internal\DirectoryInfoFailure as ServiceDirectoryInfoFailure;
use Kcms\Features\Files\Domain\Internal\DownloadFailure as ServiceDownloadFailure;
use Kcms\Features\Files\Domain\Internal\FileCriteria;
use Kcms\Features\Files\Domain\Internal\FileSearchHit;
use Kcms\Features\Files\Domain\Internal\FilterTerm;
use Kcms\Features\Files\Domain\Internal\GrantedDirectory;
use Kcms\Features\Files\Domain\Internal\GrantsOfFailure as ServiceGrantsOfFailure;
use Kcms\Features\Files\Domain\Internal\ListFailure as ServiceListFailure;
use Kcms\Features\Files\Domain\Internal\MediaTypes;
use Kcms\Features\Files\Domain\Internal\MoveFailure as ServiceMoveFailure;
use Kcms\Features\Files\Domain\Internal\NodeAtFailure as ServiceNodeAtFailure;
use Kcms\Features\Files\Domain\Internal\PreviewDeleteFailure as ServicePreviewDeleteFailure;
use Kcms\Features\Files\Domain\Internal\PreviewMoveFailure as ServicePreviewMoveFailure;
use Kcms\Features\Files\Domain\Internal\RenameFailure as ServiceRenameFailure;
use Kcms\Features\Files\Domain\Internal\SearchFilesFailure as ServiceSearchFilesFailure;
use Kcms\Features\Files\Domain\Internal\SetGrantsFailure as ServiceSetGrantsFailure;
use Kcms\Features\Files\Domain\Internal\UploadNameTaken as ServiceUploadNameTaken;
use Kcms\Features\Files\Domain\Internal\UploadRefused as ServiceUploadRefused;
use Kcms\Features\Files\Domain\Model\ActivityAction;
use Kcms\Features\Files\Domain\Model\ActivityEntry;
use Kcms\Features\Files\Domain\Model\ConflictChoice;
use Kcms\Features\Files\Domain\Model\Level;
use Kcms\Features\Files\Domain\Model\Node;
use Kcms\Features\Files\Domain\Model\NodeSortField;
use Kcms\Features\Files\Domain\Model\RootSize;
use Psr\Log\LoggerInterface;

/**
 * The Dateiablage: directories and files that positions and statuses
 * share (PRD 009, ADR 040).
 *
 * Every logged-in principal may call it; what it may see and change
 * follows the grants of the directories, which PathAccess decides. The
 * permission files.manage passes every check, and only it creates roots;
 * files.webdav opens the Dateiablage on devices (ADR 052). A node the
 * principal may not read answers like a missing one (ADR 039); an
 * anonymous principal is denied, so the app asks for a login.
 *
 * As GroupGrants of ADR 036 it lists and revokes the grants of a group
 * for files.manage, such as when a status is deleted.
 */
final class FilesFacade implements GroupGrants
{
    /** The name of an account the names port does not know. */
    private const string UNKNOWN_PERSON = 'Unbekannt';

    /** The most groups a search returns, enough for a picker. */
    private const int GROUP_SEARCH_LIMIT = 20;

    /** The table of the activity log, whose entries expire (ADR 033). */
    private const string ACTIVITY_TABLE = 'files_activity';

    /** The range of the activity log's retention in months. */
    private const int MIN_RETENTION_MONTHS = 1;

    private const int MAX_RETENTION_MONTHS = 120;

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
        private readonly GroupDirectory $groups,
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
     * The entry with these names from its root down, for a device that
     * opens the Dateiablage by path (ADR 052); without names, the level
     * above the roots. Needs files.webdav, which files.manage does not
     * include. The other methods do not check it, so every request of
     * a device asks here first.
     *
     * @param list<string> $names decoded, in any Unicode form and letter case
     */
    #[\NoDiscard]
    public function entryAt(array $names): EntryAt|EntryAtFailure
    {
        $denied = $this->security->require(FilesPermission::Mount);
        if (null !== $denied) {
            return new EntryAtDenied($denied->principalIsAnonymous);
        }
        if ([] === $names) {
            return new EntryAt(null);
        }
        $node = $this->assembly()->nodes()->nodeAt($names, $this->security->principal(), $this->isManager());
        if ($node instanceof ServiceNodeAtFailure) {
            return match ($node) {
                ServiceNodeAtFailure::UnknownEntry => EntryAtRefused::UnknownEntry,
                ServiceNodeAtFailure::DatabaseFailed => EntryAtRefused::DatabaseFailed,
            };
        }

        $entry = $this->entries([$node])[0] ?? null;

        return null === $entry ? EntryAtRefused::DatabaseFailed : new EntryAt($entry);
    }

    /**
     * The files and directories that match the query, among those the
     * principal may read along their whole path: all of them for a
     * manager (PRD 011, ADR 044). By relevance it ranks the newest 200
     * matches, a match through the folders on the path below one in the
     * name, and offers guesses when nothing matches; sorted by a field it
     * pages through every match.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function search(FileQuery $query): FilePage|SearchFilesFailure
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            return new SearchFilesDenied(true);
        }
        $result = $this->assembly()->search()->search(new FileCriteria(
            $query->words,
            $query->phrases,
            $query->excluded,
            self::terms($query->folders),
            self::terms($query->uploadedBy),
            self::terms($query->changedBy),
            self::terms($query->formats),
            self::days($query->uploaded),
            self::days($query->changed),
            match ($query->sort) {
                FileSortField::Relevance => null,
                FileSortField::Name => NodeSortField::Name,
                FileSortField::Changed => NodeSortField::Updated,
                FileSortField::ChangedBy => NodeSortField::Changer,
                FileSortField::By => NodeSortField::Creator,
                FileSortField::Size => NodeSortField::Size,
                FileSortField::Uploaded => NodeSortField::Created,
            },
            $query->descending,
            max(0, $query->offset),
            max(0, $query->limit),
        ), $principal, $this->isManager());
        if ($result instanceof ServiceSearchFilesFailure) {
            return match ($result) {
                ServiceSearchFilesFailure::InvalidDate => SearchFilesRefused::InvalidDate,
                ServiceSearchFilesFailure::NamesFailed => SearchFilesRefused::Unavailable,
                ServiceSearchFilesFailure::DatabaseFailed => SearchFilesRefused::DatabaseFailed,
            };
        }

        return new FilePage(
            array_map(static fn (FileSearchHit $hit): FileHit => new FileHit(
                $hit->node->id,
                $hit->node->kind->value,
                $hit->node->name->value(),
                $hit->node->mediaType,
                $hit->node->size,
                $hit->node->updatedAt,
                $hit->updatedBy,
                $hit->node->parentId,
                $hit->path,
                $hit->score,
                $hit->highlights,
            ), $result->hits),
            $result->total,
            $result->folderId,
        );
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
            self::etagOf($file),
        );
    }

    /**
     * The grants of the directory, whether the principal may change them,
     * and what it holds directly, as far as the principal may see it.
     * Stale grants are listed only to those who may change them.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function directoryInfo(string $directoryId): DirectoryInfoFailure|DirectoryInfoView
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            return new DirectoryInfoDenied(true);
        }
        $info = $this->assembly()->grants()->info($directoryId, $principal, $this->isManager());
        if ($info instanceof ServiceDirectoryInfoFailure) {
            return match ($info) {
                ServiceDirectoryInfoFailure::UnknownDirectory => DirectoryInfoRefused::UnknownDirectory,
                ServiceDirectoryInfoFailure::GroupsFailed => DirectoryInfoRefused::Unavailable,
                ServiceDirectoryInfoFailure::DatabaseFailed => DirectoryInfoRefused::DatabaseFailed,
            };
        }
        $directory = $info->directory->node();
        $names = $this->personNames->namesOf(array_values(array_unique([$directory->createdBy, $directory->updatedBy])));
        if ($names instanceof NamesOfFailure) {
            $this->logger->error('Names of the people who changed a directory not read', ['failure' => $names]);

            return DirectoryInfoRefused::Unavailable;
        }

        return new DirectoryInfoView(
            self::grantViews($info->grants),
            $info->canEditGrants,
            $info->files,
            $info->directories,
            $info->size,
            $directory->createdAt,
            $names[$directory->createdBy] ?? self::UNKNOWN_PERSON,
            $directory->updatedAt,
            $names[$directory->updatedBy] ?? self::UNKNOWN_PERSON,
        );
    }

    /**
     * Replaces every grant of the directory and records the change in the
     * activity log. It needs write access to the directory's parent, or
     * files.manage for a root. Only positions and statuses can be granted.
     *
     * @param list<GrantChange> $grants a later grant to the same group wins
     *
     * @return list<GrantView>|SetGrantsFailure the new grants
     */
    #[Unprotected]
    #[\NoDiscard]
    public function setGrants(string $directoryId, array $grants): array|SetGrantsFailure
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            return new SetGrantsDenied(true);
        }
        $levels = [];
        foreach ($grants as $grant) {
            $levels[$grant->groupRef] = match ($grant->level) {
                GrantLevel::Read => Level::Read,
                GrantLevel::Write => Level::Write,
            };
        }
        $set = $this->assembly()->grants()->setGrants($directoryId, $levels, $principal, $this->isManager(), $principal->user?->value);
        if ($set instanceof ServiceSetGrantsFailure) {
            return match ($set) {
                ServiceSetGrantsFailure::UnknownDirectory => SetGrantsRefused::UnknownDirectory,
                ServiceSetGrantsFailure::NotPermitted => $this->setGrantsDenied(),
                ServiceSetGrantsFailure::UnknownGroup => SetGrantsRefused::UnknownGroup,
                ServiceSetGrantsFailure::GroupsFailed => SetGrantsRefused::Unavailable,
                ServiceSetGrantsFailure::RandomnessFailed => SetGrantsRefused::RandomnessFailed,
                ServiceSetGrantsFailure::DatabaseFailed => SetGrantsRefused::DatabaseFailed,
            };
        }

        return self::grantViews($set);
    }

    /**
     * The positions and statuses whose name contains the query, for the
     * grant editor; archived positions are left out.
     *
     * @return list<GroupOptionView>|SearchGroupsFailure ordered by name
     */
    #[Unprotected]
    #[\NoDiscard]
    public function searchGroups(string $query): array|SearchGroupsFailure
    {
        if ($this->security->principal()->isAnonymous()) {
            return new SearchGroupsDenied(true);
        }
        $groups = $this->groups->search($query, self::GROUP_SEARCH_LIMIT);
        if ($groups instanceof CoreSearchGroupsFailure) {
            return match ($groups) {
                CoreSearchGroupsFailure::Denied => new SearchGroupsDenied(false),
                CoreSearchGroupsFailure::Failed => SearchGroupsRefused::Unavailable,
            };
        }

        return array_map(static fn (DirectoryGroup $group): GroupOptionView => new GroupOptionView($group->ref, $group->name, $group->kind), $groups);
    }

    /**
     * The directories that grant the group access, labelled with their
     * paths. Needs files.manage, since it shows directories regardless of
     * the principal's own access.
     */
    #[\NoDiscard]
    public function grantsOf(string $groupRef): array|GrantsOfFailure
    {
        if (null !== $this->security->require(FilesPermission::Manage)) {
            return GrantsOfFailure::Denied;
        }
        $directories = $this->assembly()->grants()->grantsOf($groupRef);
        if ($directories instanceof ServiceGrantsOfFailure) {
            return GrantsOfFailure::Failed;
        }

        return array_map(static fn (GrantedDirectory $directory): GrantedObject => new GrantedObject('files', $directory->id, $directory->path, $directory->level->value), $directories);
    }

    /**
     * Removes every grant to the group, when the group is deleted, and
     * records each removal in the activity log. Needs files.manage, which
     * the deleting workflow lends (ADR 027). It writes through the shared
     * connection: inside the transaction of the deletion it joins that one
     * and commits nothing itself.
     */
    #[\NoDiscard]
    public function revokeAll(string $groupRef): ?RevokeAllFailure
    {
        if (null !== $this->security->require(FilesPermission::Manage)) {
            return RevokeAllFailure::Denied;
        }

        return null === $this->assembly()->grants()->revokeAll($groupRef, $this->security->principal()->user?->value) ? null : RevokeAllFailure::Failed;
    }

    /**
     * Gives a directory or file a new name in its directory. A file needs
     * write access to its directory, a directory to its parent, a root
     * files.manage.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function rename(string $id, string $name): EntryView|RenameFailure
    {
        $user = $this->security->principal()->user;
        if (null === $user) {
            return new RenameDenied(true);
        }
        $node = $this->assembly()->changes()->rename($id, $name, $this->security->principal(), $this->isManager(), $user->value);
        if ($node instanceof ServiceRenameFailure) {
            return match ($node) {
                ServiceRenameFailure::UnknownEntry => RenameRefused::UnknownEntry,
                ServiceRenameFailure::NotPermitted => new RenameDenied($this->writeDeniedAnonymously()),
                ServiceRenameFailure::InvalidName => RenameRefused::InvalidName,
                ServiceRenameFailure::NameTaken => RenameRefused::NameTaken,
                ServiceRenameFailure::DatabaseFailed => RenameRefused::DatabaseFailed,
            };
        }

        return $this->entries([$node])[0] ?? RenameRefused::DatabaseFailed;
    }

    /**
     * What moving the items into the target would change: the groups
     * that would gain or lose read access to them, and the names the
     * target holds. Needs the access of move().
     *
     * @param list<string> $ids
     */
    #[Unprotected]
    #[\NoDiscard]
    public function previewMove(array $ids, string $targetId): MovePreviewView|PreviewMoveFailure
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            return new PreviewMoveDenied(true);
        }
        $preview = $this->assembly()->changes()->previewMove($ids, $targetId, $principal, $this->isManager());
        if ($preview instanceof ServicePreviewMoveFailure) {
            return match ($preview) {
                ServicePreviewMoveFailure::UnknownEntry => PreviewMoveRefused::UnknownEntry,
                ServicePreviewMoveFailure::NotPermitted => new PreviewMoveDenied($this->writeDeniedAnonymously()),
                ServicePreviewMoveFailure::IntoOwnSubtree => PreviewMoveRefused::MoveIntoOwnSubtree,
                ServicePreviewMoveFailure::GroupsFailed => PreviewMoveRefused::Unavailable,
                ServicePreviewMoveFailure::DatabaseFailed => PreviewMoveRefused::DatabaseFailed,
            };
        }
        $option = static fn (DirectoryGroup $group): GroupOptionView => new GroupOptionView($group->ref, $group->name, $group->kind);

        return new MovePreviewView(array_map($option, $preview->gains), array_map($option, $preview->loses), $preview->conflicts);
    }

    /**
     * Moves the items into the target, also into another root, and logs
     * each. Needs write access to the directory each item is in (a root:
     * files.manage) and to the target. Ask refuses a name the target
     * holds, KeepBoth numbers it, Replace deletes the target's file of
     * that name unless a backup runs; a directory is never replaced.
     *
     * @param list<string> $ids
     *
     * @return list<EntryView>|MoveFailure the moved items
     */
    #[Unprotected]
    #[\NoDiscard]
    public function move(array $ids, string $targetId, OnConflict $onConflict): array|MoveFailure
    {
        $user = $this->security->principal()->user;
        if (null === $user) {
            return new MoveDenied(true);
        }
        $choice = match ($onConflict) {
            OnConflict::Ask => ConflictChoice::Ask,
            OnConflict::Replace => ConflictChoice::Replace,
            OnConflict::KeepBoth => ConflictChoice::KeepBoth,
        };
        $moved = $this->assembly()->changes()->move($ids, $targetId, $choice, $this->security->principal(), $this->isManager(), $user->value);
        if ($moved instanceof ServiceMoveFailure) {
            return match ($moved) {
                ServiceMoveFailure::UnknownEntry => MoveRefused::UnknownEntry,
                ServiceMoveFailure::NotPermitted => new MoveDenied($this->writeDeniedAnonymously()),
                ServiceMoveFailure::IntoOwnSubtree => MoveRefused::MoveIntoOwnSubtree,
                ServiceMoveFailure::NameTaken => MoveRefused::NameTaken,
                ServiceMoveFailure::MaintenanceInProgress => MoveRefused::MaintenanceInProgress,
                ServiceMoveFailure::MaintenanceLockFailed => MoveRefused::MaintenanceLockFailed,
                ServiceMoveFailure::RandomnessFailed => MoveRefused::RandomnessFailed,
                ServiceMoveFailure::DatabaseFailed => MoveRefused::DatabaseFailed,
            };
        }

        return $this->entries($moved) ?? MoveRefused::DatabaseFailed;
    }

    /**
     * How many files and directories deleting the items would remove,
     * the whole subtrees counted. Needs the access of delete().
     *
     * @param list<string> $ids
     */
    #[Unprotected]
    #[\NoDiscard]
    public function previewDelete(array $ids): DeletePreviewView|PreviewDeleteFailure
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            return new PreviewDeleteDenied(true);
        }
        $preview = $this->assembly()->changes()->previewDelete($ids, $principal, $this->isManager());
        if ($preview instanceof ServicePreviewDeleteFailure) {
            return match ($preview) {
                ServicePreviewDeleteFailure::UnknownEntry => PreviewDeleteRefused::UnknownEntry,
                ServicePreviewDeleteFailure::NotPermitted => new PreviewDeleteDenied($this->writeDeniedAnonymously()),
                ServicePreviewDeleteFailure::DatabaseFailed => PreviewDeleteRefused::DatabaseFailed,
            };
        }

        return new DeletePreviewView($preview->files, $preview->directories);
    }

    /**
     * Deletes the items with everything below them, permanently, and
     * logs each with the counts of its subtree. Needs write access to the
     * directory each item is in, or files.manage for a root; refused
     * while a backup runs.
     *
     * @param list<string> $ids
     *
     * @return DeleteFailure|int the directories and files deleted
     */
    #[Unprotected]
    #[\NoDiscard]
    public function delete(array $ids): DeleteFailure|int
    {
        $user = $this->security->principal()->user;
        if (null === $user) {
            return new DeleteDenied(true);
        }
        $deleted = $this->assembly()->changes()->delete($ids, $this->security->principal(), $this->isManager(), $user->value);
        if ($deleted instanceof ServiceDeleteFailure) {
            return match ($deleted) {
                ServiceDeleteFailure::UnknownEntry => DeleteRefused::UnknownEntry,
                ServiceDeleteFailure::NotPermitted => new DeleteDenied($this->writeDeniedAnonymously()),
                ServiceDeleteFailure::MaintenanceInProgress => DeleteRefused::MaintenanceInProgress,
                ServiceDeleteFailure::MaintenanceLockFailed => DeleteRefused::MaintenanceLockFailed,
                ServiceDeleteFailure::RandomnessFailed => DeleteRefused::RandomnessFailed,
                ServiceDeleteFailure::DatabaseFailed => DeleteRefused::DatabaseFailed,
            };
        }

        return $deleted;
    }

    /**
     * A page of the activity log, newest first, with the names of the
     * people and groups. Needs files.manage.
     *
     * @param null|string $cursor the next cursor of the previous page, or null for the newest entries
     */
    #[\NoDiscard]
    public function activity(?string $cursor): ActivityFailure|ActivityPageView
    {
        $denied = $this->security->require(FilesPermission::Manage);
        if (null !== $denied) {
            return new ActivityDenied($denied->principalIsAnonymous);
        }
        $page = $this->assembly()->operations()->activity($cursor);
        if ($page instanceof ServiceActivityFailure) {
            return match ($page) {
                ServiceActivityFailure::InvalidCursor => ActivityRefused::InvalidCursor,
                ServiceActivityFailure::DatabaseFailed => ActivityRefused::DatabaseFailed,
            };
        }
        $users = array_values(array_unique(array_filter(array_map(static fn (ActivityEntry $entry): ?string => $entry->userRef, $page->entries), is_string(...))));
        $people = [] === $users ? [] : $this->personNames->namesOf($users);
        $refs = [];
        foreach ($page->entries as $entry) {
            $refs = [...$refs, ...array_keys(self::groupChanges($entry))];
        }
        $refs = array_values(array_unique(array_map(strval(...), $refs)));
        $groups = [] === $refs ? [] : $this->groups->describe($refs);
        if ($people instanceof NamesOfFailure || $groups instanceof DescribeGroupsFailure) {
            $this->logger->error('Names in the activity log not read', ['failure' => $people instanceof NamesOfFailure ? $people : $groups]);

            return ActivityRefused::Unavailable;
        }

        return new ActivityPageView(
            array_map(static fn (ActivityEntry $entry): ActivityEntryView => new ActivityEntryView(
                $entry->id,
                $entry->occurredAt,
                null === $entry->userRef ? null : ($people[$entry->userRef] ?? self::UNKNOWN_PERSON),
                $entry->action->value,
                $entry->path,
                self::detail($entry, $groups),
            ), $page->entries),
            $page->next?->value(),
        );
    }

    /**
     * The total size of the files below each root, and the free space of
     * the storage. Needs files.manage.
     */
    #[\NoDiscard]
    public function usage(): UsageFailure|UsageView
    {
        $denied = $this->security->require(FilesPermission::Manage);
        if (null !== $denied) {
            return new UsageDenied($denied->principalIsAnonymous);
        }
        $operations = $this->assembly()->operations();
        $roots = $operations->rootSizes();
        if (null === $roots) {
            return UsageRefused::DatabaseFailed;
        }

        return new UsageView(
            array_map(static fn (RootSize $root): RootUsageView => new RootUsageView($root->root->id, $root->root->name->value(), $root->size), $roots),
            $operations->freeBytes(),
        );
    }

    /**
     * The settings of the Dateiablage. Needs files.manage.
     */
    #[\NoDiscard]
    public function settings(): FilesSettingsView|SettingsFailure
    {
        $denied = $this->security->require(FilesPermission::Manage);
        if (null !== $denied) {
            return new SettingsDenied($denied->principalIsAnonymous);
        }
        $months = $this->assembly()->operations()->retentionMonths();

        return null === $months ? SettingsRefused::DatabaseFailed : new FilesSettingsView($months);
    }

    /**
     * Replaces how many months entries of the activity log are kept,
     * from 1 to 120; it applies to entries written from now on. Needs
     * files.manage.
     */
    #[\NoDiscard]
    public function saveSettings(int $activityRetentionMonths): ?SaveSettingsFailure
    {
        $denied = $this->security->require(FilesPermission::Manage);
        if (null !== $denied) {
            return new SaveSettingsDenied($denied->principalIsAnonymous);
        }
        if ($activityRetentionMonths < self::MIN_RETENTION_MONTHS || $activityRetentionMonths > self::MAX_RETENTION_MONTHS) {
            return SaveSettingsRefused::RetentionOutOfRange;
        }

        return $this->assembly()->operations()->saveRetentionMonths($activityRetentionMonths) ? null : SaveSettingsRefused::DatabaseFailed;
    }

    /**
     * The jobs of the feature (ADR 033): the weekly sweep of stored bytes
     * without a node.
     *
     * @return list<Job>
     */
    #[Unprotected]
    public function jobs(): array
    {
        return [new FilesOrphanSweepJob(fn () => $this->assembly()->operations(), $this->logger)];
    }

    /**
     * The tables whose rows expire (ADR 033): the activity log, after
     * the retention of the settings.
     *
     * @return list<ExpiringTable>
     */
    #[Unprotected]
    public static function expiringTables(): array
    {
        return [new ExpiringTable(self::ACTIVITY_TABLE)];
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
    private function writeDeniedAnonymously(): bool
    {
        $denied = $this->security->require(FilesPermission::Manage);

        return null !== $denied && $denied->principalIsAnonymous;
    }

    /**
     * The groups whose access an entry records changed: the level before
     * and after, null for none.
     *
     * @return array<string, array{?string, ?string}> by group reference
     */
    private static function groupChanges(ActivityEntry $entry): array
    {
        $detail = $entry->detail;
        if (ActivityAction::Revoke === $entry->action && is_string($detail['group'] ?? null) && is_string($detail['level'] ?? null)) {
            return [$detail['group'] => [$detail['level'], null]];
        }
        if (ActivityAction::Grants !== $entry->action) {
            return [];
        }
        $before = is_array($detail['before'] ?? null) ? $detail['before'] : [];
        $after = is_array($detail['after'] ?? null) ? $detail['after'] : [];
        $changes = [];
        foreach (array_keys($before + $after) as $ref) {
            $from = $before[$ref] ?? null;
            $to = $after[$ref] ?? null;
            if ($from !== $to) {
                $changes[(string) $ref] = [$from, $to];
            }
        }

        return $changes;
    }

    /**
     * @param array<string, DirectoryGroup> $groups
     */
    private static function detail(ActivityEntry $entry, array $groups): ActivityDetailView
    {
        $detail = $entry->detail;
        $int = static fn (string $key): ?int => is_int($detail[$key] ?? null) ? $detail[$key] : null;
        $changes = [];
        foreach (self::groupChanges($entry) as $ref => [$before, $after]) {
            $changes[] = new ActivityGroupChangeView($groups[$ref]->name ?? '', $before, $after);
        }

        return new ActivityDetailView(
            $int('files'),
            $int('directories'),
            $int('previousSize'),
            $int('size'),
            is_string($detail['to'] ?? null) ? $detail['to'] : null,
            $changes,
        );
    }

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

    #[\NoDiscard]
    private function setGrantsDenied(): SetGrantsDenied
    {
        $denied = $this->security->require(FilesPermission::Manage);

        return new SetGrantsDenied(null !== $denied && $denied->principalIsAnonymous);
    }

    /**
     * @param list<FileFilter> $filters
     *
     * @return list<FilterTerm>
     */
    private static function terms(array $filters): array
    {
        return array_map(static fn (FileFilter $filter): FilterTerm => new FilterTerm($filter->values, $filter->negated), $filters);
    }

    /**
     * @param list<FileDateRange> $ranges
     *
     * @return list<DayRange>
     */
    private static function days(array $ranges): array
    {
        return array_map(static fn (FileDateRange $range): DayRange => new DayRange($range->from, $range->to), $ranges);
    }

    /**
     * @param list<DescribedGrant> $grants
     *
     * @return list<GrantView>
     */
    private static function grantViews(array $grants): array
    {
        return array_map(
            static fn (DescribedGrant $grant): GrantView => new GrantView(
                new GrantedGroupView(
                    $grant->grant->groupRef,
                    $grant->group->name ?? '',
                    $grant->group->kind ?? '',
                    $grant->group->archived ?? false,
                    null === $grant->group,
                ),
                match ($grant->grant->level) {
                    Level::Read => GrantLevel::Read,
                    Level::Write => GrantLevel::Write,
                },
            ),
            $grants,
        );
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
                $node->isDirectory() ? null : self::etagOf($node),
            ),
            $nodes,
        );
    }

    /**
     * The entity tag of a file, without quotes. Replacing keeps the ID, so
     * the change time and size tell versions apart.
     */
    private static function etagOf(Node $file): string
    {
        return sprintf('%s-%s-%d', $file->id, $file->updatedAt->format('YmdHis'), $file->size ?? 0);
    }

    private function assembly(): FilesAssembly
    {
        return $this->assembly ??= new FilesAssembly($this->persistence, $this->clock, $this->logger, $this->storageDirectory, $this->maintenanceLock, $this->groups, $this->personNames);
    }
}
