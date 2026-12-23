<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Core\TextMatching\PublicApi\Score;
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
use Kcms\Features\Semesters\Domain\PublicApi\DateRange;
use Kcms\Features\Semesters\Domain\PublicApi\SearchSemestersDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SearchSemestersFailure;
use Kcms\Features\Semesters\Domain\PublicApi\SearchSemestersUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterHit;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterQuery;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterSort;
use Kcms\Features\Semesters\Domain\PublicApi\SortDirection;

/**
 * The semesters of the Semesters feature for the global search, for
 * callers with semesters.view.
 */
final readonly class SemestersSearchSource implements SearchSource
{
    public function __construct(private SemestersFacade $semesters) {}

    public function kinds(): array
    {
        return [Kind::Semester];
    }

    public function filters(Kind $kind): array
    {
        return [];
    }

    #[\NoDiscard]
    public function search(Kind $kind, SearchCriteria $criteria, int $limit): SearchHits|SearchSourceFailure
    {
        $starts = [];
        $ends = [];
        foreach ($criteria->dates as $date) {
            switch ($date->field) {
                case DateField::Start:
                    $starts[] = new DateRange($date->from, $date->to);

                    break;

                case DateField::End:
                    $ends[] = new DateRange($date->from, $date->to);

                    break;

                default:
                    return new UnknownFilter($date->field->value);
            }
        }
        $page = $this->semesters->searchSemesters(new SemesterQuery(
            $criteria->words,
            $criteria->phrases,
            $criteria->excluded,
            $starts,
            $ends,
            'start' === $criteria->sort?->field ? SemesterSort::Start : SemesterSort::Relevance,
            ($criteria->sort->descending ?? true) ? SortDirection::Descending : SortDirection::Ascending,
            0,
            $limit,
        ));
        if ($page instanceof SearchSemestersFailure) {
            return match (true) {
                $page instanceof SearchSemestersDenied => SearchSourceRefused::Denied,
                $page instanceof SearchSemestersUnavailable => SearchSourceRefused::Unavailable,
            };
        }

        return new SearchHits(
            array_map(static fn (SemesterHit $semester): SearchHit => new SearchHit(
                Kind::Semester,
                $semester->displayName,
                [SearchDetail::period($semester->startsOn, $semester->endsOn)],
                $semester->highlights,
                // Without words every semester matches all of them, newer ones first.
                $semester->score ?? new Score(MatchKind::AllWordStarts, 0, $semester->startsOn),
                Target::semester($semester->id),
            ), $page->semesters),
            $page->total,
        );
    }

    public function related(SearchHit $of, int $limit): array
    {
        return [];
    }
}
