<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Features\Semesters\Domain\PublicApi\DateRange;
use Kcms\Features\Semesters\Domain\PublicApi\SearchSemestersDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SearchSemestersFailure;
use Kcms\Features\Semesters\Domain\PublicApi\SearchSemestersUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterHit;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterQuery;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterSort;
use Kcms\Features\Semesters\Presentation\Api\Models\HydrateSemesterSearchRequestFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\SemesterDateRange;
use Kcms\Features\Semesters\Presentation\Api\Models\SemesterSearchRequestHydrator;
use Kcms\Features\Semesters\Presentation\Api\Models\SemesterSearchResult;
use Kcms\Features\Semesters\Presentation\Api\Models\SemesterSearchResultSemestersItem;

/**
 * v1/semesters.search: one page of the semesters that match a search.
 */
final readonly class SemestersSearchController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = SemesterSearchRequestHydrator::hydrate($body);
        if ($input instanceof HydrateSemesterSearchRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $page = $this->semesters->searchSemesters(new SemesterQuery(
            $input->words,
            $input->phrases,
            $input->excluded,
            array_map(self::range(...), $input->starts),
            array_map(self::range(...), $input->ends),
            'start' === $input->sort->field ? SemesterSort::Start : SemesterSort::Relevance,
            SemestersModel::direction($input->sort->direction),
            $input->offset,
            $input->limit,
        ));
        if ($page instanceof SearchSemestersFailure) {
            $problem = match (true) {
                $page instanceof SearchSemestersDenied => Problem::permissionDenied($page->principalIsAnonymous),
                $page instanceof SearchSemestersUnavailable => match ($page) {
                    SearchSemestersUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new SemesterSearchResult(array_map(
            static fn (SemesterHit $hit): SemesterSearchResultSemestersItem => new SemesterSearchResultSemestersItem(
                $hit->id,
                $hit->displayName,
                $hit->startsOn,
                $hit->endsOn,
                $hit->score?->value(),
                MatchKind::Guess === $hit->score?->kind,
                SemestersModel::highlights($hit->highlights),
            ),
            $page->semesters,
        ), $page->total));
    }

    private static function range(SemesterDateRange $range): DateRange
    {
        return new DateRange($range->from, $range->to);
    }
}
