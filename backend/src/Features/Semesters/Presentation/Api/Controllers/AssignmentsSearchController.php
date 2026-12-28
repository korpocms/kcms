<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Features\Semesters\Domain\PublicApi\AssignmentHit;
use Kcms\Features\Semesters\Domain\PublicApi\AssignmentQuery;
use Kcms\Features\Semesters\Domain\PublicApi\AssignmentSort;
use Kcms\Features\Semesters\Domain\PublicApi\DateRange;
use Kcms\Features\Semesters\Domain\PublicApi\NameFilter;
use Kcms\Features\Semesters\Domain\PublicApi\PositionKind;
use Kcms\Features\Semesters\Domain\PublicApi\SearchAssignmentsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SearchAssignmentsFailure;
use Kcms\Features\Semesters\Domain\PublicApi\SearchAssignmentsUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Models\AssignmentNameFilter;
use Kcms\Features\Semesters\Presentation\Api\Models\AssignmentSearchRequestHydrator;
use Kcms\Features\Semesters\Presentation\Api\Models\AssignmentSearchResult;
use Kcms\Features\Semesters\Presentation\Api\Models\AssignmentSearchResultAssignmentsItem;
use Kcms\Features\Semesters\Presentation\Api\Models\AssignmentSearchResultAssignmentsItemHighlights;
use Kcms\Features\Semesters\Presentation\Api\Models\HydrateAssignmentSearchRequestFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\SemesterDateRange;

/**
 * v1/semesters.assignments.search: one page of who held which position,
 * as a search finds them.
 */
final readonly class AssignmentsSearchController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = AssignmentSearchRequestHydrator::hydrate($body);
        if ($input instanceof HydrateAssignmentSearchRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $page = $this->semesters->searchAssignments(new AssignmentQuery(
            $input->words,
            $input->phrases,
            $input->excluded,
            array_map(self::filter(...), $input->members),
            array_map(self::filter(...), $input->semesters),
            array_map(self::filter(...), $input->positions),
            array_map(static fn (string $kind): PositionKind => 'office' === $kind ? PositionKind::Office : PositionKind::Charge, $input->kinds),
            array_map(static fn (string $state): ?bool => match ($state) {
                'yes' => true,
                'no' => false,
                default => null,
            }, $input->discharged),
            array_map(static fn (SemesterDateRange $range): DateRange => new DateRange($range->from, $range->to), $input->starts),
            match ($input->sort->field) {
                'semester' => AssignmentSort::Semester,
                'position' => AssignmentSort::Position,
                'member' => AssignmentSort::Member,
                default => AssignmentSort::Relevance,
            },
            SemestersModel::direction($input->sort->direction),
            $input->offset,
            $input->limit,
        ));
        if ($page instanceof SearchAssignmentsFailure) {
            $problem = match (true) {
                $page instanceof SearchAssignmentsDenied => Problem::permissionDenied($page->principalIsAnonymous),
                $page instanceof SearchAssignmentsUnavailable => match ($page) {
                    SearchAssignmentsUnavailable::DatabaseFailed, SearchAssignmentsUnavailable::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new AssignmentSearchResult(array_map(
            static fn (AssignmentHit $hit): AssignmentSearchResultAssignmentsItem => new AssignmentSearchResultAssignmentsItem(
                $hit->semesterId,
                $hit->semesterName,
                $hit->startsOn,
                $hit->positionId,
                $hit->positionName,
                $hit->abbreviation,
                $hit->isCharge,
                $hit->memberId,
                $hit->memberName,
                $hit->isDischarged,
                $hit->score?->value(),
                MatchKind::Guess === $hit->score?->kind,
                new AssignmentSearchResultAssignmentsItemHighlights(
                    SemestersModel::highlights($hit->highlights->positionName),
                    SemestersModel::highlights($hit->highlights->semesterName),
                    SemestersModel::highlights($hit->highlights->memberName),
                ),
            ),
            $page->assignments,
        ), $page->total));
    }

    private static function filter(AssignmentNameFilter $filter): NameFilter
    {
        return new NameFilter($filter->values, $filter->negated);
    }
}
