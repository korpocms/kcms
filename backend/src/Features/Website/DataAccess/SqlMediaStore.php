<?php

declare(strict_types=1);

namespace Kcms\Features\Website\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Website\Domain\Model\MediaImage;
use Kcms\Features\Website\Domain\Model\PageUse;
use Kcms\Features\Website\Domain\Ports\AllMediaFailure;
use Kcms\Features\Website\Domain\Ports\DeleteMediaRowFailure;
use Kcms\Features\Website\Domain\Ports\InsertMediaFailure;
use Kcms\Features\Website\Domain\Ports\MediaByIdsFailure;
use Kcms\Features\Website\Domain\Ports\MediaStore;
use Kcms\Features\Website\Domain\Ports\MediaUsageFailure;
use Psr\Log\LoggerInterface;

/**
 * The rows of website_media, read and written with plain SQL. A failed
 * statement is logged here, with the details the failures leave out.
 */
final readonly class SqlMediaStore implements MediaStore
{
    private const string DATE_TIME = 'Y-m-d H:i:s';

    private const string COLUMNS = 'id, name, mime, width, height, bytes, uploaded_by, uploaded_at';

    private const string UUID = '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/';

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function all(): AllMediaFailure|array
    {
        $rows = $this->persistence->fetchAll('SELECT '.self::COLUMNS.' FROM website_media ORDER BY uploaded_at DESC, id');
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Images not read', ['failure' => $rows]);

            return AllMediaFailure::DatabaseFailed;
        }

        return array_map(self::image(...), $rows);
    }

    #[\NoDiscard]
    public function byIds(array $ids): array|MediaByIdsFailure
    {
        if ([] === $ids) {
            return [];
        }
        $rows = $this->persistence->fetchAll(
            'SELECT '.self::COLUMNS.' FROM website_media WHERE id IN ('.implode(', ', array_fill(0, count($ids), '?')).')',
            $ids,
        );
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Images not read', ['failure' => $rows]);

            return MediaByIdsFailure::DatabaseFailed;
        }
        $images = [];
        foreach ($rows as $row) {
            $image = self::image($row);
            $images[$image->id] = $image;
        }

        return $images;
    }

    #[\NoDiscard]
    public function insert(MediaImage $image): ?InsertMediaFailure
    {
        $inserted = $this->persistence->executeStatement(
            'INSERT INTO website_media ('.self::COLUMNS.') VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $image->id,
                $image->name,
                $image->mime,
                $image->width,
                $image->height,
                $image->bytes,
                $image->uploadedBy,
                $image->uploadedAt->setTimezone(new \DateTimeZone('UTC'))->format(self::DATE_TIME),
            ],
        );
        if ($inserted instanceof ExecuteStatementFailure) {
            $this->logger->error('Image not saved', ['failure' => $inserted, 'image' => $image->id]);

            return InsertMediaFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function delete(string $id): ?DeleteMediaRowFailure
    {
        $deleted = $this->persistence->executeStatement('DELETE FROM website_media WHERE id = ?', [$id]);
        if ($deleted instanceof ExecuteStatementFailure) {
            $this->logger->error('Image not deleted', ['failure' => $deleted, 'image' => $id]);

            return DeleteMediaRowFailure::DatabaseFailed;
        }

        return 0 === $deleted ? DeleteMediaRowFailure::UnknownImage : null;
    }

    /**
     * Every UUID in the stored blocks counts, so this needs no knowledge
     * of the fields that name an image. Those of other things match none.
     */
    #[\NoDiscard]
    public function usage(): array|MediaUsageFailure
    {
        $rows = $this->persistence->fetchAll(
            'SELECT page.id, latest.title, CONCAT(latest.blocks, latest.seo) AS content,
                CONCAT(published.blocks, published.seo) AS published_content
            FROM website_page page
            JOIN website_revision latest ON latest.page_id = page.id
                AND latest.number = (SELECT MAX(number) FROM website_revision WHERE page_id = page.id)
            LEFT JOIN website_revision published ON published.id = page.published_revision_id
            ORDER BY latest.title, page.slug',
        );
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Use of images not read', ['failure' => $rows]);

            return MediaUsageFailure::DatabaseFailed;
        }
        $usage = [];
        foreach ($rows as $row) {
            $use = new PageUse(self::string($row, 'id'), self::string($row, 'title'));
            $published = null === ($row['published_content'] ?? null) ? '' : self::string($row, 'published_content');
            preg_match_all(self::UUID, self::string($row, 'content').$published, $matches);
            foreach (array_unique($matches[0]) as $id) {
                $usage[$id][] = $use;
            }
        }

        return $usage;
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function image(array $row): MediaImage
    {
        $uploadedAt = \DateTimeImmutable::createFromFormat('!'.self::DATE_TIME, self::string($row, 'uploaded_at'), new \DateTimeZone('UTC'));
        if (false === $uploadedAt) {
            throw new Unrecoverable('the column uploaded_at of website_media is a DATETIME: the schema declares it so');
        }

        return new MediaImage(
            self::string($row, 'id'),
            self::string($row, 'name'),
            self::string($row, 'mime'),
            (int) self::string($row, 'width'),
            (int) self::string($row, 'height'),
            (int) self::string($row, 'bytes'),
            self::string($row, 'uploaded_by'),
            $uploadedAt,
        );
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
