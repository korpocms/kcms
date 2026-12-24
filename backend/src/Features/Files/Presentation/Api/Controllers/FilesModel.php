<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Features\Files\Domain\PublicApi\ActivityEntryView;
use Kcms\Features\Files\Domain\PublicApi\ActivityGroupChangeView;
use Kcms\Features\Files\Domain\PublicApi\ActivityPageView;
use Kcms\Features\Files\Domain\PublicApi\CrumbView;
use Kcms\Features\Files\Domain\PublicApi\DirectoryInfoView;
use Kcms\Features\Files\Domain\PublicApi\EntryView;
use Kcms\Features\Files\Domain\PublicApi\FileHit;
use Kcms\Features\Files\Domain\PublicApi\FilePage;
use Kcms\Features\Files\Domain\PublicApi\GrantView;
use Kcms\Features\Files\Domain\PublicApi\ListingView;
use Kcms\Features\Files\Presentation\Api\Models\FilesActivityDetail;
use Kcms\Features\Files\Presentation\Api\Models\FilesActivityEntry;
use Kcms\Features\Files\Presentation\Api\Models\FilesActivityGroupChange;
use Kcms\Features\Files\Presentation\Api\Models\FilesActivityPage;
use Kcms\Features\Files\Presentation\Api\Models\FilesCrumb;
use Kcms\Features\Files\Presentation\Api\Models\FilesDirectoryInfo;
use Kcms\Features\Files\Presentation\Api\Models\FilesEntry;
use Kcms\Features\Files\Presentation\Api\Models\FilesErrorCode;
use Kcms\Features\Files\Presentation\Api\Models\FilesGrant;
use Kcms\Features\Files\Presentation\Api\Models\FilesGrantedGroup;
use Kcms\Features\Files\Presentation\Api\Models\FilesListing;
use Kcms\Features\Files\Presentation\Api\Models\FilesListingDirectory;
use Kcms\Features\Files\Presentation\Api\Models\FilesSearchEntry;
use Kcms\Features\Files\Presentation\Api\Models\FilesSearchResult;

/**
 * Maps directories, files, and refused changes of the Dateiablage to the
 * API (ADR 032). Times go out as UTC timestamps in RFC 3339 form.
 */
final class FilesModel
{
    private function __construct() {}

    /**
     * @param int $uploadLimit the largest file in bytes the host accepts in one upload
     */
    public static function listing(ListingView $listing, int $uploadLimit): FilesListing
    {
        $directory = $listing->directory;

        return new FilesListing(
            null === $directory ? null : new FilesListingDirectory(
                $directory->id,
                $directory->name,
                array_map(static fn (CrumbView $crumb): FilesCrumb => new FilesCrumb($crumb->id, $crumb->name), $directory->path),
                $directory->canWrite,
            ),
            array_map(self::entry(...), $listing->entries),
            $uploadLimit,
        );
    }

    public static function entry(EntryView $entry): FilesEntry
    {
        return new FilesEntry(
            $entry->id,
            $entry->kind,
            $entry->name,
            $entry->mediaType,
            $entry->size,
            self::time($entry->updatedAt),
            $entry->updatedBy,
        );
    }

    public static function searchResult(FilePage $page): FilesSearchResult
    {
        return new FilesSearchResult(
            array_map(static fn (FileHit $hit): FilesSearchEntry => new FilesSearchEntry(
                $hit->id,
                $hit->kind,
                $hit->name,
                $hit->mediaType,
                $hit->size,
                self::time($hit->updatedAt),
                $hit->updatedBy,
                $hit->directoryId,
                $hit->path,
                $hit->score->value(),
                MatchKind::Guess === $hit->score->kind,
                array_map(static fn (array $range): array => [$range[0], $range[1]], $hit->highlights),
            ), $page->entries),
            $page->total,
        );
    }

    public static function directoryInfo(DirectoryInfoView $info): FilesDirectoryInfo
    {
        return new FilesDirectoryInfo(
            self::grants($info->grants),
            $info->canEditGrants,
            $info->files,
            $info->directories,
            $info->size,
            self::time($info->createdAt),
            $info->createdBy,
            self::time($info->updatedAt),
            $info->updatedBy,
        );
    }

    /**
     * @param list<GrantView> $grants
     *
     * @return list<FilesGrant>
     */
    public static function grants(array $grants): array
    {
        return array_map(
            static fn (GrantView $grant): FilesGrant => new FilesGrant(
                new FilesGrantedGroup($grant->group->ref, $grant->group->name, $grant->group->kind, $grant->group->archived, $grant->group->stale),
                $grant->level->value,
            ),
            $grants,
        );
    }

    public static function activity(ActivityPageView $page): FilesActivityPage
    {
        return new FilesActivityPage(
            array_map(static fn (ActivityEntryView $entry): FilesActivityEntry => new FilesActivityEntry(
                $entry->id,
                self::time($entry->occurredAt),
                $entry->person,
                $entry->action,
                $entry->path,
                new FilesActivityDetail(
                    $entry->detail->files,
                    $entry->detail->directories,
                    $entry->detail->previousSize,
                    $entry->detail->size,
                    $entry->detail->to,
                    array_map(static fn (ActivityGroupChangeView $change): FilesActivityGroupChange => new FilesActivityGroupChange($change->name, $change->before, $change->after), $entry->detail->groups),
                ),
            ), $page->entries),
            $page->nextCursor,
        );
    }

    public static function moveIntoOwnSubtree(): Problem
    {
        return Problem::businessError(FilesErrorCode::MoveIntoOwnSubtree->value, 'A directory cannot move into itself or below itself.');
    }

    public static function unknownGroup(): Problem
    {
        return Problem::businessError(FilesErrorCode::UnknownGroup->value, 'A group is neither a position nor a status, or no longer exists.');
    }

    public static function unknownDirectory(): Problem
    {
        return Problem::businessError(FilesErrorCode::UnknownDirectory->value, 'No directory or file has this ID.');
    }

    public static function invalidName(): Problem
    {
        return Problem::businessError(FilesErrorCode::InvalidName->value, 'The name is not allowed on Windows, macOS, or Linux.');
    }

    public static function nameTaken(): Problem
    {
        return Problem::businessError(FilesErrorCode::NameTaken->value, 'The directory already has a directory or file with this name.');
    }

    public static function insufficientSpace(): Problem
    {
        return Problem::businessError(FilesErrorCode::InsufficientSpace->value, 'The server is nearly full.');
    }

    public static function maintenanceInProgress(): Problem
    {
        return Problem::businessError(FilesErrorCode::MaintenanceInProgress->value, 'A backup is running; replacing files is possible again afterwards.');
    }

    private static function time(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z');
    }
}
