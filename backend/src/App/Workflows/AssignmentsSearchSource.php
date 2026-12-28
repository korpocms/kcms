<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Core\TextMatching\PublicApi\Score;
use Kcms\Features\Omnisearch\Domain\Extensions\DateField;
use Kcms\Features\Omnisearch\Domain\Extensions\DetailFlag;
use Kcms\Features\Omnisearch\Domain\Extensions\Kind;
use Kcms\Features\Omnisearch\Domain\Extensions\RelatedFailure;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchCriteria;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchDetail;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchFilter;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchHit;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchHits;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSource;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSourceFailure;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSourceRefused;
use Kcms\Features\Omnisearch\Domain\Extensions\Target;
use Kcms\Features\Omnisearch\Domain\Extensions\TargetType;
use Kcms\Features\Omnisearch\Domain\Extensions\UnknownFilter;
use Kcms\Features\Semesters\Domain\PublicApi\AssignmentHit;
use Kcms\Features\Semesters\Domain\PublicApi\AssignmentQuery;
use Kcms\Features\Semesters\Domain\PublicApi\AssignmentSort;
use Kcms\Features\Semesters\Domain\PublicApi\DateRange;
use Kcms\Features\Semesters\Domain\PublicApi\MemberPositionView;
use Kcms\Features\Semesters\Domain\PublicApi\NameFilter;
use Kcms\Features\Semesters\Domain\PublicApi\PositionKind;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsOfMemberDenied;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsOfMemberFailure;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsOfMemberRefused;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsOfMemberUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\SearchAssignmentsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SearchAssignmentsFailure;
use Kcms\Features\Semesters\Domain\PublicApi\SearchAssignmentsUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersPermission;
use Kcms\Features\Semesters\Domain\PublicApi\SortDirection;

/**
 * The Chargen und Ämter of the Semesters feature for the global search:
 * who held which position in which semester, for callers with
 * semesters.view (and members.view, which the member names need). For a
 * member it adds their latest Chargen und Ämter as related results.
 */
final readonly class AssignmentsSearchSource implements SearchSource
{
    /** The values of discharged: discharged, not discharged, not decided yet. */
    private const array DISCHARGE_STATES = ['yes' => true, 'no' => false, 'open' => null];

    public function __construct(
        private SemestersFacade $semesters,
        private Security $security,
    ) {}

    public function kinds(): array
    {
        return [Kind::Charge, Kind::Office];
    }

    public function filters(Kind $kind): array
    {
        return Kind::Charge === $kind ? ['member', 'semester', 'position', 'discharged'] : ['member', 'semester', 'position'];
    }

    #[\NoDiscard]
    public function search(Kind $kind, SearchCriteria $criteria, int $limit): SearchHits|SearchSourceFailure
    {
        $starts = [];
        foreach ($criteria->dates as $date) {
            if (DateField::Start !== $date->field) {
                return new UnknownFilter($date->field->value);
            }
            $starts[] = new DateRange($date->from, $date->to);
        }
        $filters = ['member' => [], 'semester' => [], 'position' => []];
        $discharged = self::DISCHARGE_STATES;
        foreach ($criteria->filters as $filter) {
            if ('discharged' === $filter->name) {
                $discharged = array_intersect_key($discharged, self::discharged($filter));

                continue;
            }
            if (!isset($filters[$filter->name])) {
                return new UnknownFilter($filter->name);
            }
            $filters[$filter->name][] = new NameFilter($filter->values, $filter->negated);
        }
        if ([] === $discharged) {
            return new SearchHits([], 0);
        }
        $page = $this->semesters->searchAssignments(new AssignmentQuery(
            $criteria->words,
            $criteria->phrases,
            $criteria->excluded,
            $filters['member'],
            $filters['semester'],
            $filters['position'],
            [Kind::Charge === $kind ? PositionKind::Charge : PositionKind::Office],
            count(self::DISCHARGE_STATES) === count($discharged) ? [] : array_values($discharged),
            $starts,
            match ($criteria->sort?->field) {
                'semester' => AssignmentSort::Semester,
                'position' => AssignmentSort::Position,
                'member' => AssignmentSort::Member,
                default => AssignmentSort::Relevance,
            },
            ($criteria->sort->descending ?? true) ? SortDirection::Descending : SortDirection::Ascending,
            0,
            $limit,
        ));
        if ($page instanceof SearchAssignmentsFailure) {
            return match (true) {
                $page instanceof SearchAssignmentsDenied => SearchSourceRefused::Denied,
                $page instanceof SearchAssignmentsUnavailable => SearchSourceRefused::Unavailable,
            };
        }

        return new SearchHits(
            array_map(static fn (AssignmentHit $hit): SearchHit => new SearchHit(
                $kind,
                $hit->positionName.' '.$hit->semesterName,
                self::details($hit->memberName, $hit->isCharge && true === $hit->isDischarged),
                [
                    ...$hit->highlights->positionName,
                    ...array_map(
                        static fn (array $range): array => [$range[0] + self::length($hit->positionName) + 1, $range[1] + self::length($hit->positionName) + 1],
                        $hit->highlights->semesterName,
                    ),
                ],
                // Without words every assignment matches all of them, newer semesters first.
                $hit->score ?? new Score(MatchKind::AllWordStarts, 0, $hit->startsOn),
                Target::assignment($hit->semesterId, $hit->positionId, $hit->memberId),
            ), $page->assignments),
            $page->total,
        );
    }

    /**
     * The latest Chargen und Ämter of a member, newest first, for a caller
     * who may see them in the search.
     */
    #[\NoDiscard]
    public function related(SearchHit $of, int $limit): array|RelatedFailure
    {
        if (TargetType::Member !== $of->target->type || null === $of->target->id || $limit < 1) {
            return [];
        }
        if (!$this->security->principal()->holds(SemestersPermission::View)) {
            return RelatedFailure::Denied;
        }
        $positions = $this->semesters->positionsOfMember($of->target->id);
        if ($positions instanceof PositionsOfMemberFailure) {
            return match (true) {
                $positions instanceof PositionsOfMemberDenied => RelatedFailure::Denied,
                $positions instanceof PositionsOfMemberRefused => match ($positions) {
                    PositionsOfMemberRefused::UnknownMember => RelatedFailure::Denied,
                },
                $positions instanceof PositionsOfMemberUnavailable => RelatedFailure::Unavailable,
            };
        }
        $memberId = $of->target->id;

        return array_map(
            static fn (MemberPositionView $position): SearchHit => new SearchHit(
                $position->isCharge ? Kind::Charge : Kind::Office,
                $position->positionName.' '.$position->semesterName,
                self::details($of->title, $position->isCharge && true === $position->isDischarged),
                [],
                new Score(MatchKind::AllWordStarts, 0, $position->startsOn),
                Target::assignment($position->semesterId, $position->positionId, $memberId),
            ),
            array_slice(array_reverse($positions), 0, $limit),
        );
    }

    /**
     * The discharge states the filter wants, keyed like DISCHARGE_STATES.
     *
     * @return array<string, ?bool>
     */
    private static function discharged(SearchFilter $filter): array
    {
        $named = array_intersect_key(self::DISCHARGE_STATES, array_flip(array_map(strtolower(...), $filter->values)));

        return $filter->negated ? array_diff_key(self::DISCHARGE_STATES, $named) : $named;
    }

    /**
     * The member's name and whether the Charge is discharged.
     *
     * @return list<SearchDetail>
     */
    private static function details(string $memberName, bool $isDischarged): array
    {
        $details = '' === $memberName ? [] : [SearchDetail::text($memberName)];
        if ($isDischarged) {
            $details[] = SearchDetail::flag(DetailFlag::Discharged);
        }

        return $details;
    }

    /** The length of a text in UTF-16 code units, as highlights count. */
    private static function length(string $text): int
    {
        return intdiv(strlen(mb_convert_encoding($text, 'UTF-16LE', 'UTF-8')), 2);
    }
}
