<?php

declare(strict_types=1);

namespace Kcms\Features\Website\DataAccess;

use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception as DbalException;
use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Website\Domain\Model\ListedPage;
use Kcms\Features\Website\Domain\Model\NavigationEntry;
use Kcms\Features\Website\Domain\Model\SiteSettings;
use Kcms\Features\Website\Domain\Model\VisibleEntry;
use Kcms\Features\Website\Domain\Ports\ListedPagesFailure;
use Kcms\Features\Website\Domain\Ports\NavigationFailure;
use Kcms\Features\Website\Domain\Ports\ReplaceNavigationFailure;
use Kcms\Features\Website\Domain\Ports\SaveContactEmailFailure;
use Kcms\Features\Website\Domain\Ports\SettingsFailure;
use Kcms\Features\Website\Domain\Ports\SiteStore;
use Kcms\Features\Website\Domain\Ports\VisibleNavigationFailure;
use Psr\Log\LoggerInterface;

/**
 * The rows of website_navigation and website_settings, and the published
 * pages for the sitemap, with plain SQL. A failed statement is logged
 * here, with the details the failures leave out.
 */
final readonly class SqlSiteStore implements SiteStore
{
    /** MySQL's and MariaDB's error code for a foreign key without its row. */
    private const int MISSING_REFERENCE = 1452;

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function navigation(): array|NavigationFailure
    {
        $rows = $this->persistence->fetchAll('SELECT label, page_id, url FROM website_navigation ORDER BY position');
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Navigation not read', ['failure' => $rows]);

            return NavigationFailure::DatabaseFailed;
        }

        return array_map(static fn (array $row): NavigationEntry => new NavigationEntry(
            self::optionalString($row, 'label') ?? '',
            self::optionalString($row, 'page_id'),
            self::optionalString($row, 'url'),
        ), $rows);
    }

    #[\NoDiscard]
    public function visibleNavigation(): array|VisibleNavigationFailure
    {
        $rows = $this->persistence->fetchAll(
            'SELECT entry.label, entry.url, page.slug, settings.id IS NOT NULL AS is_homepage
            FROM website_navigation entry
            LEFT JOIN website_page page ON page.id = entry.page_id
            LEFT JOIN website_settings settings ON settings.homepage_page_id = page.id
            WHERE entry.url IS NOT NULL OR page.published_revision_id IS NOT NULL
            ORDER BY entry.position',
        );
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Visible navigation not read', ['failure' => $rows]);

            return VisibleNavigationFailure::DatabaseFailed;
        }

        return array_map(static fn (array $row): VisibleEntry => new VisibleEntry(
            self::optionalString($row, 'label') ?? '',
            self::optionalString($row, 'slug'),
            '1' === self::optionalString($row, 'is_homepage'),
            self::optionalString($row, 'url'),
        ), $rows);
    }

    #[\NoDiscard]
    public function replaceNavigation(array $entries): ?ReplaceNavigationFailure
    {
        $connection = $this->persistence->connection();

        try {
            $connection->beginTransaction();
        } catch (DbalException $e) {
            $this->logger->error('Navigation not saved', ['exception' => $e]);

            return ReplaceNavigationFailure::DatabaseFailed;
        }
        $isCommitted = false;

        try {
            $written = $this->persistence->executeStatement('DELETE FROM website_navigation');
            foreach ($entries as $position => $entry) {
                if ($written instanceof ExecuteStatementFailure) {
                    break;
                }
                $written = $this->persistence->executeStatement(
                    'INSERT INTO website_navigation (position, label, page_id, url) VALUES (?, ?, ?, ?)',
                    [$position, $entry->label, $entry->pageId, $entry->url],
                );
            }
            if ($written instanceof ExecuteStatementFailure) {
                if (self::MISSING_REFERENCE === $written->errorCode) {
                    return ReplaceNavigationFailure::UnknownPage;
                }
                $this->logger->error('Navigation not saved', ['failure' => $written]);

                return ReplaceNavigationFailure::DatabaseFailed;
            }
            $connection->commit();
            $isCommitted = true;

            return null;
        } catch (DbalException $e) {
            $this->logger->error('Navigation not saved', ['exception' => $e]);

            return ReplaceNavigationFailure::DatabaseFailed;
        } finally {
            if (!$isCommitted) {
                $this->rollBack($connection);
            }
        }
    }

    #[\NoDiscard]
    public function settings(): SettingsFailure|SiteSettings
    {
        $rows = $this->persistence->fetchAll('SELECT homepage_page_id, contact_email FROM website_settings WHERE id = 1');
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Website settings not read', ['failure' => $rows]);

            return SettingsFailure::DatabaseFailed;
        }
        $row = $rows[0] ?? [];

        return new SiteSettings(self::optionalString($row, 'homepage_page_id'), self::optionalString($row, 'contact_email'));
    }

    #[\NoDiscard]
    public function saveContactEmail(?string $address): ?SaveContactEmailFailure
    {
        $saved = $this->persistence->executeStatement('UPDATE website_settings SET contact_email = ? WHERE id = 1', [$address]);
        if ($saved instanceof ExecuteStatementFailure) {
            $this->logger->error('Contact address not saved', ['failure' => $saved]);

            return SaveContactEmailFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function listedPages(): array|ListedPagesFailure
    {
        $rows = $this->persistence->fetchAll(
            'SELECT page.slug, settings.id IS NOT NULL AS is_homepage, revision.id, revision.created_at, revision.seo
            FROM website_page page
            JOIN website_revision revision ON revision.id = page.published_revision_id
            LEFT JOIN website_settings settings ON settings.homepage_page_id = page.id
            ORDER BY page.slug',
        );
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Pages of the sitemap not read', ['failure' => $rows]);

            return ListedPagesFailure::DatabaseFailed;
        }
        $pages = [];
        foreach ($rows as $row) {
            $seo = SeoJson::decode(self::optionalString($row, 'seo') ?? '');
            if ($seo instanceof DecodeSeoFailure) {
                // Whether it may be listed is unknown, so it is not.
                $this->logger->error('Page left out of the sitemap', ['failure' => $seo, 'revision' => self::optionalString($row, 'id')]);

                continue;
            }
            if ($seo->isIndexed) {
                $pages[] = new ListedPage(
                    self::optionalString($row, 'slug') ?? '',
                    '1' === self::optionalString($row, 'is_homepage'),
                    self::savedAt($row),
                );
            }
        }

        return $pages;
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
     */
    private static function savedAt(array $row): \DateTimeImmutable
    {
        $value = \DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', self::optionalString($row, 'created_at') ?? '', new \DateTimeZone('UTC'));
        if (false === $value) {
            throw new Unrecoverable('created_at of website_revision is a DATETIME: the schema declares it so');
        }

        return $value;
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function optionalString(array $row, string $column): ?string
    {
        $value = $row[$column] ?? null;

        return is_scalar($value) ? (string) $value : null;
    }
}
