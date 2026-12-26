<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Features\Files\Domain\PublicApi\FileDateRange;
use Kcms\Features\Files\Domain\PublicApi\FileFilter;
use Kcms\Features\Files\Domain\PublicApi\FileHit;
use Kcms\Features\Files\Domain\PublicApi\FileQuery;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\FileSortField;
use Kcms\Features\Files\Domain\PublicApi\SearchFilesDenied;
use Kcms\Features\Files\Domain\PublicApi\SearchFilesFailure;
use Kcms\Features\Files\Domain\PublicApi\SearchFilesRefused;
use Kcms\Features\Omnisearch\Domain\Extensions\DateField;
use Kcms\Features\Omnisearch\Domain\Extensions\Kind;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchCriteria;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchDetail;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchHit;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchHits;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSource;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSourceFailure;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSourceRefused;
use Kcms\Features\Omnisearch\Domain\Extensions\Target;
use Kcms\Features\Omnisearch\Domain\Extensions\UnknownFilter;

/**
 * The files and folders of the Dateiablage for the global search. Files
 * decides what the caller may read along the whole path (ADR 040).
 */
final readonly class FilesSearchSource implements SearchSource
{
    public function __construct(private FilesFacade $files) {}

    public function kinds(): array
    {
        return [Kind::File];
    }

    public function filters(Kind $kind): array
    {
        return ['folder', 'by', 'changed-by', 'format'];
    }

    #[\NoDiscard]
    public function search(Kind $kind, SearchCriteria $criteria, int $limit): SearchHits|SearchSourceFailure
    {
        $filters = ['folder' => [], 'by' => [], 'changed-by' => [], 'format' => []];
        foreach ($criteria->filters as $filter) {
            if (!isset($filters[$filter->name])) {
                return new UnknownFilter($filter->name);
            }
            $filters[$filter->name][] = new FileFilter($filter->values, $filter->negated);
        }
        $uploaded = [];
        $changed = [];
        foreach ($criteria->dates as $date) {
            switch ($date->field) {
                case DateField::Uploaded:
                    $uploaded[] = new FileDateRange($date->from, $date->to);

                    break;

                case DateField::Changed:
                    $changed[] = new FileDateRange($date->from, $date->to);

                    break;

                default:
                    return new UnknownFilter($date->field->value);
            }
        }
        $sort = match ($criteria->sort?->field) {
            'name' => FileSortField::Name,
            'changed' => FileSortField::Changed,
            'changed-by' => FileSortField::ChangedBy,
            'by' => FileSortField::By,
            'size' => FileSortField::Size,
            'uploaded' => FileSortField::Uploaded,
            default => FileSortField::Relevance,
        };
        $page = $this->files->search(new FileQuery(
            $criteria->words,
            $criteria->phrases,
            $criteria->excluded,
            $filters['folder'],
            $filters['by'],
            $filters['changed-by'],
            $filters['format'],
            $uploaded,
            $changed,
            $sort,
            $criteria->sort->descending ?? false,
            0,
            $limit,
        ));
        if ($page instanceof SearchFilesFailure) {
            return match (true) {
                $page instanceof SearchFilesDenied => SearchSourceRefused::Denied,
                $page instanceof SearchFilesRefused => match ($page) {
                    SearchFilesRefused::InvalidDate => SearchSourceRefused::InvalidDate,
                    SearchFilesRefused::Unavailable, SearchFilesRefused::DatabaseFailed => SearchSourceRefused::Unavailable,
                },
            };
        }

        return new SearchHits(
            array_map(self::hit(...), $page->entries),
            $page->total,
            null === $page->folderId ? null : Target::directory($page->folderId),
        );
    }

    public function related(SearchHit $of, int $limit): array
    {
        return [];
    }

    /**
     * A file opens the folder it lies in, a folder itself. The details are
     * the path, who changed it last, and the day of that change.
     */
    private static function hit(FileHit $entry): SearchHit
    {
        $details = [];
        if ([] !== $entry->path) {
            $details[] = SearchDetail::text(implode(' / ', $entry->path));
        }
        if ('' !== $entry->updatedBy) {
            $details[] = SearchDetail::text($entry->updatedBy);
        }
        $details[] = SearchDetail::date($entry->updatedAt->setTimezone(InstanceTimeZone::zone())->format('Y-m-d'));

        return new SearchHit(
            Kind::File,
            $entry->name,
            $details,
            $entry->highlights,
            $entry->score,
            'directory' === $entry->kind ? Target::directory($entry->id) : Target::file($entry->id, $entry->directoryId),
        );
    }
}
