<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Pages\Domain\Model\Page;
use Kcms\Features\Pages\Domain\Model\ParseSlugFailure;
use Kcms\Features\Pages\Domain\Model\PublishedRevision;
use Kcms\Features\Pages\Domain\Model\Revision;
use Kcms\Features\Pages\Domain\Model\Slug;
use Kcms\Features\Pages\Domain\Ports\InsertPageFailure;
use Kcms\Features\Pages\Domain\Ports\InsertRevisionFailure;
use Kcms\Features\Pages\Domain\Ports\PageStore;
use Kcms\Features\Pages\Domain\Ports\PublishedRevisionFailure;
use Kcms\Features\Pages\Domain\Ports\PublishRevisionFailure;
use Kcms\Features\Pages\Domain\Ports\SelectHomepageFailure;
use Psr\Log\LoggerInterface;

/**
 * The rows of pages_page, pages_revision, and pages_settings, read and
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

    /** SEO attributes follow with the site settings; until then a revision has none. */
    private const string NO_SEO = '{}';

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function published(?Slug $slug): PublishedRevision|PublishedRevisionFailure
    {
        $rows = $this->persistence->fetchAll(
            'SELECT page.slug, settings.id IS NOT NULL AS is_homepage,
                revision.id, revision.page_id, revision.number, revision.author_id, revision.created_at, revision.title, revision.blocks
            FROM pages_page page
            JOIN pages_revision revision ON revision.id = page.published_revision_id
            LEFT JOIN pages_settings settings ON settings.homepage_page_id = page.id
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
        if ($storedSlug instanceof ParseSlugFailure || $blocks instanceof DecodeBlocksFailure) {
            $this->logger->error('Published page is corrupt', ['failure' => $storedSlug instanceof ParseSlugFailure ? $storedSlug : $blocks, 'revision' => self::string($row, 'id')]);

            return PublishedRevisionFailure::CorruptRecord;
        }

        return new PublishedRevision($storedSlug, '1' === self::string($row, 'is_homepage'), new Revision(
            self::string($row, 'id'),
            self::string($row, 'page_id'),
            (int) self::string($row, 'number'),
            self::string($row, 'author_id'),
            self::dateTime($row, 'created_at'),
            self::string($row, 'title'),
            $blocks,
        ));
    }

    #[\NoDiscard]
    public function insertPage(Page $page): ?InsertPageFailure
    {
        $inserted = $this->persistence->executeStatement(
            'INSERT INTO pages_page (id, slug, published_revision_id, created_at) VALUES (?, ?, ?, ?)',
            [$page->id, $page->slug->value, $page->publishedRevisionId, $page->createdAt->format(self::DATE_TIME)],
        );
        if ($inserted instanceof ExecuteStatementFailure) {
            if (self::DUPLICATE_KEY === $inserted->errorCode) {
                return InsertPageFailure::SlugTaken;
            }
            $this->logger->error('Page not saved', ['failure' => $inserted, 'page' => $page->id]);

            return InsertPageFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function insertRevision(Revision $revision): ?InsertRevisionFailure
    {
        $inserted = $this->persistence->executeStatement(
            'INSERT INTO pages_revision (id, page_id, number, author_id, created_at, title, seo, blocks) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $revision->id,
                $revision->pageId,
                $revision->number,
                $revision->authorId,
                $revision->createdAt->format(self::DATE_TIME),
                $revision->title,
                self::NO_SEO,
                BlockJson::encode($revision->blocks),
            ],
        );
        if ($inserted instanceof ExecuteStatementFailure) {
            if (self::DUPLICATE_KEY === $inserted->errorCode) {
                return InsertRevisionFailure::NumberTaken;
            }
            $this->logger->error('Revision not saved', ['failure' => $inserted, 'page' => $revision->pageId]);

            return InsertRevisionFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function publish(string $pageId, ?string $revisionId): ?PublishRevisionFailure
    {
        // The foreign key covers the page too, so the revision of another
        // page is refused.
        $published = $this->persistence->executeStatement('UPDATE pages_page SET published_revision_id = ? WHERE id = ?', [$revisionId, $pageId]);
        if ($published instanceof ExecuteStatementFailure) {
            if (self::MISSING_REFERENCE === $published->errorCode) {
                return PublishRevisionFailure::UnknownRevision;
            }
            $this->logger->error('Page not published', ['failure' => $published, 'page' => $pageId]);

            return PublishRevisionFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function selectHomepage(string $pageId): ?SelectHomepageFailure
    {
        $selected = $this->persistence->executeStatement('UPDATE pages_settings SET homepage_page_id = ? WHERE id = 1', [$pageId]);
        if ($selected instanceof ExecuteStatementFailure) {
            if (self::MISSING_REFERENCE === $selected->errorCode) {
                return SelectHomepageFailure::UnknownPage;
            }
            $this->logger->error('Homepage not selected', ['failure' => $selected, 'page' => $pageId]);

            return SelectHomepageFailure::DatabaseFailed;
        }

        return null;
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
            throw new Unrecoverable("the column {$column} of pages_revision is a DATETIME: the schema declares it so");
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
