<?php

declare(strict_types=1);

namespace Kcms\Features\Website\DataAccess;

use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception as DbalException;
use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Failure;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Features\Website\Domain\Model\DraftRevision;
use Kcms\Features\Website\Domain\Model\Page;
use Kcms\Features\Website\Domain\Model\PageSummary;
use Kcms\Features\Website\Domain\Model\ParseSlugFailure;
use Kcms\Features\Website\Domain\Model\PublishedRevision;
use Kcms\Features\Website\Domain\Model\Revision;
use Kcms\Features\Website\Domain\Model\Seo;
use Kcms\Features\Website\Domain\Model\Slug;
use Kcms\Features\Website\Domain\Ports\ChangeSlugFailure;
use Kcms\Features\Website\Domain\Ports\DeletePageFailure;
use Kcms\Features\Website\Domain\Ports\DraftRevisionFailure;
use Kcms\Features\Website\Domain\Ports\InsertPageFailure;
use Kcms\Features\Website\Domain\Ports\InsertRevisionFailure;
use Kcms\Features\Website\Domain\Ports\PageStore;
use Kcms\Features\Website\Domain\Ports\PublishedRevisionFailure;
use Kcms\Features\Website\Domain\Ports\PublishRevisionFailure;
use Kcms\Features\Website\Domain\Ports\SelectHomepageFailure;
use Kcms\Features\Website\Domain\Ports\SummariesFailure;
use Kcms\Features\Website\Domain\Ports\UnpublishPageFailure;
use Psr\Log\LoggerInterface;

/**
 * The rows of website_page, website_revision, and website_settings, read and
 * written with plain SQL. A failed statement is logged here, with the
 * details the failures leave out.
 */
final readonly class SqlPageStore implements PageStore
{
    private const string DATE_TIME = 'Y-m-d H:i:s';

    /** MySQL's and MariaDB's error code for a duplicate key. */
    private const int DUPLICATE_KEY = 1062;

    /** Their error code for a foreign key without its row. */
    private const int MISSING_REFERENCE = 1452;

    /** The number of the latest revision of the row "page". */
    private const string LATEST = '(SELECT MAX(number) FROM website_revision WHERE page_id = page.id)';

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function published(?Slug $slug): PublishedRevision|PublishedRevisionFailure
    {
        $rows = $this->persistence->fetchAll(
            'SELECT page.slug, settings.id IS NOT NULL AS is_homepage,
                revision.id, revision.page_id, revision.number, revision.author_id, revision.created_at, revision.title, revision.seo, revision.blocks
            FROM website_page page
            JOIN website_revision revision ON revision.id = page.published_revision_id
            LEFT JOIN website_settings settings ON settings.homepage_page_id = page.id
            WHERE '.(null === $slug ? 'settings.id IS NOT NULL' : 'page.slug = ?'),
            null === $slug ? [] : [$slug->value],
        );
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Published page not read', ['failure' => $rows, 'slug' => $slug?->value]);

            return PublishedRevisionFailure::DatabaseFailed;
        }
        if ([] === $rows) {
            return PublishedRevisionFailure::NotFound;
        }
        $row = $rows[0];
        $storedSlug = Slug::parse(self::string($row, 'slug'));
        $blocks = BlockJson::decode(self::string($row, 'blocks'));
        $seo = SeoJson::decode(self::string($row, 'seo'));
        if ($storedSlug instanceof ParseSlugFailure || $blocks instanceof DecodeBlocksFailure || $seo instanceof DecodeSeoFailure) {
            $this->logger->error('Published page is corrupt', ['failure' => array_find([$storedSlug, $blocks, $seo], static fn (mixed $part): bool => $part instanceof Failure), 'revision' => self::string($row, 'id')]);

            return PublishedRevisionFailure::CorruptRecord;
        }

        return new PublishedRevision($storedSlug, '1' === self::string($row, 'is_homepage'), self::revision($row, $blocks, $seo));
    }

    #[\NoDiscard]
    public function summaries(): array|SummariesFailure
    {
        $rows = $this->persistence->fetchAll(
            'SELECT page.id, page.slug, settings.id IS NOT NULL AS is_homepage, published.number AS published_number,
                revision.number, revision.title, revision.created_at
            FROM website_page page
            JOIN website_revision revision ON revision.page_id = page.id AND revision.number = '.self::LATEST.'
            LEFT JOIN website_revision published ON published.id = page.published_revision_id
            LEFT JOIN website_settings settings ON settings.homepage_page_id = page.id
            ORDER BY revision.title, page.slug',
        );
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Pages not read', ['failure' => $rows]);

            return SummariesFailure::DatabaseFailed;
        }

        return array_map(static fn (array $row): PageSummary => new PageSummary(
            self::string($row, 'id'),
            self::string($row, 'slug'),
            self::string($row, 'title'),
            '1' === self::string($row, 'is_homepage'),
            (int) self::string($row, 'number'),
            self::optionalNumber($row, 'published_number'),
            self::dateTime($row, 'created_at'),
        ), $rows);
    }

    #[\NoDiscard]
    public function draft(Slug|string $page): DraftRevision|DraftRevisionFailure
    {
        $key = $page instanceof Slug ? $page->value : $page;
        $rows = $this->persistence->fetchAll(
            'SELECT page.slug, settings.id IS NOT NULL AS is_homepage, published.number AS published_number,
                revision.id, revision.page_id, revision.number, revision.author_id, revision.created_at, revision.title, revision.seo, revision.blocks
            FROM website_page page
            JOIN website_revision revision ON revision.page_id = page.id AND revision.number = '.self::LATEST.'
            LEFT JOIN website_revision published ON published.id = page.published_revision_id
            LEFT JOIN website_settings settings ON settings.homepage_page_id = page.id
            WHERE '.($page instanceof Slug ? 'page.slug = ?' : 'page.id = ?'),
            [$key],
        );
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Draft not read', ['failure' => $rows, 'page' => $key]);

            return DraftRevisionFailure::DatabaseFailed;
        }
        if ([] === $rows) {
            return DraftRevisionFailure::NotFound;
        }
        $row = $rows[0];
        $slug = Slug::parse(self::string($row, 'slug'));
        $blocks = BlockJson::decode(self::string($row, 'blocks'));
        $seo = SeoJson::decode(self::string($row, 'seo'));
        if ($slug instanceof ParseSlugFailure || $blocks instanceof DecodeBlocksFailure || $seo instanceof DecodeSeoFailure) {
            $this->logger->error('Draft is corrupt', ['failure' => array_find([$slug, $blocks, $seo], static fn (mixed $part): bool => $part instanceof Failure), 'revision' => self::string($row, 'id')]);

            return DraftRevisionFailure::CorruptRecord;
        }

        return new DraftRevision(
            $slug,
            '1' === self::string($row, 'is_homepage'),
            self::optionalNumber($row, 'published_number'),
            self::revision($row, $blocks, $seo),
        );
    }

    #[\NoDiscard]
    public function insertPage(Page $page, Revision $first): ?InsertPageFailure
    {
        $connection = $this->persistence->connection();

        try {
            $connection->beginTransaction();
        } catch (DbalException $e) {
            $this->logger->error('Page not saved', ['exception' => $e, 'page' => $page->id]);

            return InsertPageFailure::DatabaseFailed;
        }
        $isCommitted = false;

        try {
            $inserted = $this->persistence->executeStatement(
                'INSERT INTO website_page (id, slug, created_at) VALUES (?, ?, ?)',
                [$page->id, $page->slug->value, $page->createdAt->format(self::DATE_TIME)],
            );
            if ($inserted instanceof ExecuteStatementFailure && self::DUPLICATE_KEY === $inserted->errorCode) {
                return InsertPageFailure::SlugTaken;
            }
            if (!$inserted instanceof ExecuteStatementFailure) {
                $inserted = $this->insertRevisionRow($first);
            }
            if ($inserted instanceof ExecuteStatementFailure) {
                $this->logger->error('Page not saved', ['failure' => $inserted, 'page' => $page->id]);

                return InsertPageFailure::DatabaseFailed;
            }
            $connection->commit();
            $isCommitted = true;

            return null;
        } catch (DbalException $e) {
            $this->logger->error('Page not saved', ['exception' => $e, 'page' => $page->id]);

            return InsertPageFailure::DatabaseFailed;
        } finally {
            if (!$isCommitted) {
                $this->rollBack($connection);
            }
        }
    }

    #[\NoDiscard]
    public function insertRevision(Revision $revision): ?InsertRevisionFailure
    {
        $inserted = $this->insertRevisionRow($revision);
        if ($inserted instanceof ExecuteStatementFailure) {
            if (self::DUPLICATE_KEY === $inserted->errorCode) {
                return InsertRevisionFailure::NumberTaken;
            }
            if (self::MISSING_REFERENCE === $inserted->errorCode) {
                return InsertRevisionFailure::UnknownPage;
            }
            $this->logger->error('Revision not saved', ['failure' => $inserted, 'page' => $revision->pageId]);

            return InsertRevisionFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function publish(string $pageId, int $number): ?PublishRevisionFailure
    {
        $published = $this->persistence->executeStatement(
            'UPDATE website_page page
            JOIN website_revision revision ON revision.page_id = page.id AND revision.number = ?
            SET page.published_revision_id = revision.id
            WHERE page.id = ?',
            [$number, $pageId],
        );
        // An update that changes nothing counts no rows, also for a
        // revision that is published already.
        $revisions = 0 === $published
            ? $this->persistence->fetchAll('SELECT id FROM website_revision WHERE page_id = ? AND number = ?', [$pageId, $number])
            : [[]];
        if ($published instanceof ExecuteStatementFailure || $revisions instanceof FetchAllFailure) {
            $this->logger->error('Page not published', ['failure' => $published instanceof ExecuteStatementFailure ? $published : $revisions, 'page' => $pageId]);

            return PublishRevisionFailure::DatabaseFailed;
        }

        return [] === $revisions ? PublishRevisionFailure::UnknownRevision : null;
    }

    #[\NoDiscard]
    public function unpublish(string $pageId): ?UnpublishPageFailure
    {
        $unpublished = $this->persistence->executeStatement(
            'UPDATE website_page SET published_revision_id = NULL
            WHERE id = ? AND NOT EXISTS (SELECT 1 FROM website_settings WHERE homepage_page_id = website_page.id)',
            [$pageId],
        );
        $rows = 0 === $unpublished ? $this->pageState($pageId) : [];
        if ($unpublished instanceof ExecuteStatementFailure || $rows instanceof FetchAllFailure) {
            $this->logger->error('Page not unpublished', ['failure' => $unpublished instanceof ExecuteStatementFailure ? $unpublished : $rows, 'page' => $pageId]);

            return UnpublishPageFailure::DatabaseFailed;
        }

        return match (true) {
            0 !== $unpublished => null,
            [] === $rows => UnpublishPageFailure::UnknownPage,
            '1' === self::string($rows[0], 'is_homepage') => UnpublishPageFailure::IsHomepage,
            default => null,
        };
    }

    #[\NoDiscard]
    public function deletePage(string $pageId): ?DeletePageFailure
    {
        $deleted = $this->persistence->executeStatement(
            'DELETE FROM website_page
            WHERE id = ? AND published_revision_id IS NULL AND NOT EXISTS (SELECT 1 FROM website_settings WHERE homepage_page_id = website_page.id)',
            [$pageId],
        );
        $rows = 0 === $deleted ? $this->pageState($pageId) : [];
        if ($deleted instanceof ExecuteStatementFailure || $rows instanceof FetchAllFailure) {
            $this->logger->error('Page not deleted', ['failure' => $deleted instanceof ExecuteStatementFailure ? $deleted : $rows, 'page' => $pageId]);

            return DeletePageFailure::DatabaseFailed;
        }

        return match (true) {
            0 !== $deleted => null,
            [] === $rows => DeletePageFailure::UnknownPage,
            '1' === self::string($rows[0], 'is_homepage') => DeletePageFailure::IsHomepage,
            default => DeletePageFailure::IsPublished,
        };
    }

    #[\NoDiscard]
    public function selectHomepage(string $pageId): ?SelectHomepageFailure
    {
        $selected = $this->persistence->executeStatement(
            'UPDATE website_settings SET homepage_page_id = ?
            WHERE id = 1 AND EXISTS (SELECT 1 FROM website_page WHERE id = ? AND published_revision_id IS NOT NULL)',
            [$pageId, $pageId],
        );
        $rows = 0 === $selected ? $this->pageState($pageId) : [];
        if ($selected instanceof ExecuteStatementFailure || $rows instanceof FetchAllFailure) {
            $this->logger->error('Homepage not selected', ['failure' => $selected instanceof ExecuteStatementFailure ? $selected : $rows, 'page' => $pageId]);

            return SelectHomepageFailure::DatabaseFailed;
        }

        return match (true) {
            0 !== $selected => null,
            [] === $rows => SelectHomepageFailure::UnknownPage,
            // The homepage stays published, so selecting it again changes nothing.
            '1' === self::string($rows[0], 'is_homepage') => null,
            default => SelectHomepageFailure::NotPublished,
        };
    }

    #[\NoDiscard]
    public function changeSlug(string $pageId, Slug $slug, bool $alsoPublished): ?ChangeSlugFailure
    {
        $changed = $this->persistence->executeStatement(
            'UPDATE website_page SET slug = ? WHERE id = ?'.($alsoPublished ? '' : ' AND published_revision_id IS NULL'),
            [$slug->value, $pageId],
        );
        if ($changed instanceof ExecuteStatementFailure && self::DUPLICATE_KEY === $changed->errorCode) {
            return ChangeSlugFailure::SlugTaken;
        }
        $rows = 0 === $changed ? $this->persistence->fetchAll('SELECT slug FROM website_page WHERE id = ?', [$pageId]) : [];
        if ($changed instanceof ExecuteStatementFailure || $rows instanceof FetchAllFailure) {
            $this->logger->error('Address of a page not changed', ['failure' => $changed instanceof ExecuteStatementFailure ? $changed : $rows, 'page' => $pageId]);

            return ChangeSlugFailure::DatabaseFailed;
        }

        return match (true) {
            0 !== $changed => null,
            [] === $rows => ChangeSlugFailure::UnknownPage,
            // An update that changes nothing counts no rows.
            $slug->value === self::string($rows[0], 'slug') => null,
            default => ChangeSlugFailure::IsPublished,
        };
    }

    /**
     * Whether the page is the homepage, or no row for an unknown page.
     *
     * @return FetchAllFailure|list<array<string, mixed>>
     */
    #[\NoDiscard]
    private function pageState(string $pageId): array|FetchAllFailure
    {
        return $this->persistence->fetchAll(
            'SELECT settings.id IS NOT NULL AS is_homepage FROM website_page page LEFT JOIN website_settings settings ON settings.homepage_page_id = page.id WHERE page.id = ?',
            [$pageId],
        );
    }

    #[\NoDiscard]
    private function insertRevisionRow(Revision $revision): ExecuteStatementFailure|int
    {
        return $this->persistence->executeStatement(
            'INSERT INTO website_revision (id, page_id, number, author_id, created_at, title, seo, blocks) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $revision->id,
                $revision->pageId,
                $revision->number,
                $revision->authorId,
                $revision->createdAt->format(self::DATE_TIME),
                $revision->title,
                SeoJson::encode($revision->seo),
                BlockJson::encode($revision->blocks),
            ],
        );
    }

    private function rollBack(Connection $connection): void
    {
        try {
            $connection->rollBack();
        } catch (DbalException $e) {
            $this->logger->error('Transaction not rolled back', ['exception' => $e]);
        }
    }

    /**
     * @param array<string, mixed> $row
     * @param list<Block>          $blocks
     */
    private static function revision(array $row, array $blocks, Seo $seo): Revision
    {
        return new Revision(
            self::string($row, 'id'),
            self::string($row, 'page_id'),
            (int) self::string($row, 'number'),
            self::string($row, 'author_id'),
            self::dateTime($row, 'created_at'),
            self::string($row, 'title'),
            $blocks,
            $seo,
        );
    }

    /**
     * A number of a row that a LEFT JOIN may not have found.
     *
     * @param array<string, mixed> $row
     */
    private static function optionalNumber(array $row, string $column): ?int
    {
        return null === ($row[$column] ?? null) ? null : (int) self::string($row, $column);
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
            throw new Unrecoverable("the column {$column} of website_revision is a DATETIME: the schema declares it so");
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
