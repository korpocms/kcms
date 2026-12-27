<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Photos\Domain\Model\AlbumCount;
use Kcms\Features\Photos\Domain\Model\Photo;
use Kcms\Features\Photos\Domain\Ports\AlbumCountsFailure;
use Kcms\Features\Photos\Domain\Ports\DeletePhotoRowsFailure;
use Kcms\Features\Photos\Domain\Ports\InsertPhotoFailure;
use Kcms\Features\Photos\Domain\Ports\PhotoByIdFailure;
use Kcms\Features\Photos\Domain\Ports\PhotosOfEventFailure;
use Kcms\Features\Photos\Domain\Ports\PhotoStore;
use Kcms\Features\Photos\Domain\Ports\SetPublicFailure;
use Psr\Log\LoggerInterface;

/**
 * The rows of photos_photo, read and written with plain SQL. A failed
 * statement is logged here, with the details the failures leave out.
 */
final readonly class SqlPhotoStore implements PhotoStore
{
    private const string DATE_TIME = 'Y-m-d H:i:s';

    private const string COLUMNS = 'id, event_ref, is_public, taken_at, width, height, size, original_name, uploaded_by, uploaded_at';

    /** By the time taken, photos without one last, then by upload and name. */
    private const string ORDER = 'taken_at IS NULL, taken_at, uploaded_at, original_name, id';

    /** How many photos stand for an album on its card. */
    private const int PREVIEWS = 3;

    /** The most values in one `IN (…)` list; longer lists are split. */
    private const int CHUNK = 500;

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function insert(Photo $photo): ?InsertPhotoFailure
    {
        $inserted = $this->persistence->executeStatement(
            'INSERT INTO photos_photo ('.self::COLUMNS.') VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $photo->id,
                $photo->eventRef,
                $photo->isPublic ? 1 : 0,
                $photo->takenAt?->format(self::DATE_TIME),
                $photo->width,
                $photo->height,
                $photo->size,
                $photo->originalName,
                $photo->uploadedBy,
                $photo->uploadedAt->format(self::DATE_TIME),
            ],
        );
        if ($inserted instanceof ExecuteStatementFailure) {
            $this->logger->error('Photo not saved', ['failure' => $inserted, 'photo' => $photo->id]);

            return InsertPhotoFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function ofEvent(string $eventRef): array|PhotosOfEventFailure
    {
        $rows = $this->persistence->fetchAll('SELECT '.self::COLUMNS.' FROM photos_photo WHERE event_ref = ? ORDER BY '.self::ORDER, [$eventRef]);
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Photos of an event not read', ['failure' => $rows, 'event' => $eventRef]);

            return PhotosOfEventFailure::DatabaseFailed;
        }

        return array_map(self::photoOf(...), $rows);
    }

    #[\NoDiscard]
    public function byId(string $id): Photo|PhotoByIdFailure
    {
        $rows = $this->persistence->fetchAll('SELECT '.self::COLUMNS.' FROM photos_photo WHERE id = ?', [$id]);
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Photo not read', ['failure' => $rows, 'photo' => $id]);

            return PhotoByIdFailure::DatabaseFailed;
        }

        return [] === $rows ? PhotoByIdFailure::UnknownPhoto : self::photoOf($rows[0]);
    }

    #[\NoDiscard]
    public function albums(): AlbumCountsFailure|array
    {
        $rows = $this->persistence->fetchAll(
            'SELECT event_ref, id, photo_count FROM (
                SELECT event_ref, id, COUNT(*) OVER (PARTITION BY event_ref) AS photo_count,
                    ROW_NUMBER() OVER (PARTITION BY event_ref ORDER BY '.self::ORDER.') AS position
                FROM photos_photo
            ) ranked WHERE position <= '.self::PREVIEWS.' ORDER BY event_ref, position',
        );
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Albums not read', ['failure' => $rows]);

            return AlbumCountsFailure::DatabaseFailed;
        }
        $counts = [];
        $previews = [];
        foreach ($rows as $row) {
            $eventRef = self::string($row, 'event_ref');
            $counts[$eventRef] = (int) self::string($row, 'photo_count');
            $previews[$eventRef][] = self::string($row, 'id');
        }
        $albums = [];
        foreach ($counts as $eventRef => $count) {
            $albums[] = new AlbumCount((string) $eventRef, $count, $previews[$eventRef]);
        }

        return $albums;
    }

    #[\NoDiscard]
    public function setPublic(array $ids, bool $isPublic): ?SetPublicFailure
    {
        foreach (array_chunk($ids, self::CHUNK) as $chunk) {
            $changed = $this->persistence->executeStatement(
                'UPDATE photos_photo SET is_public = ? WHERE id IN ('.implode(', ', array_fill(0, count($chunk), '?')).')',
                [$isPublic ? 1 : 0, ...$chunk],
            );
            if ($changed instanceof ExecuteStatementFailure) {
                $this->logger->error('Visibility of photos not saved', ['failure' => $changed]);

                return SetPublicFailure::DatabaseFailed;
            }
        }

        return null;
    }

    #[\NoDiscard]
    public function delete(array $ids): ?DeletePhotoRowsFailure
    {
        foreach (array_chunk($ids, self::CHUNK) as $chunk) {
            $deleted = $this->persistence->executeStatement(
                'DELETE FROM photos_photo WHERE id IN ('.implode(', ', array_fill(0, count($chunk), '?')).')',
                $chunk,
            );
            if ($deleted instanceof ExecuteStatementFailure) {
                $this->logger->error('Photos not deleted', ['failure' => $deleted]);

                return DeletePhotoRowsFailure::DatabaseFailed;
            }
        }

        return null;
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function photoOf(array $row): Photo
    {
        $takenAt = $row['taken_at'] ?? null;

        return new Photo(
            self::string($row, 'id'),
            self::string($row, 'event_ref'),
            '1' === self::string($row, 'is_public'),
            null === $takenAt ? null : self::dateTime($row, 'taken_at'),
            (int) self::string($row, 'width'),
            (int) self::string($row, 'height'),
            (int) self::string($row, 'size'),
            self::string($row, 'original_name'),
            self::string($row, 'uploaded_by'),
            self::dateTime($row, 'uploaded_at'),
        );
    }

    /**
     * A DATETIME column as UTC time.
     *
     * @param array<string, mixed> $row
     */
    private static function dateTime(array $row, string $column): \DateTimeImmutable
    {
        $value = \DateTimeImmutable::createFromFormat('!'.self::DATE_TIME, self::string($row, $column), new \DateTimeZone('UTC'));
        if (false === $value) {
            throw new Unrecoverable("the column {$column} of photos_photo is a DATETIME: the schema declares it so");
        }

        return $value;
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
}
