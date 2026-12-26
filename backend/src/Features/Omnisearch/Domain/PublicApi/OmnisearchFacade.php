<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Omnisearch\Domain\Extensions\DateField;
use Kcms\Features\Omnisearch\Domain\Extensions\DateRange;
use Kcms\Features\Omnisearch\Domain\Extensions\DetailType;
use Kcms\Features\Omnisearch\Domain\Extensions\Kind;
use Kcms\Features\Omnisearch\Domain\Extensions\RelatedFailure;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchCriteria;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchDetail;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchFilter;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchHit;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchHits;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSort;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSource;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSourceFailure;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSourceRefused;
use Kcms\Features\Omnisearch\Domain\Extensions\Target;
use Kcms\Features\Omnisearch\Domain\Extensions\TargetType;
use Kcms\Features\Omnisearch\Domain\Extensions\UnknownFilter;

/**
 * The global search (PRD 011, ADR 043): asks the source of every
 * requested kind, picks the best result of all kinds, cuts each kind to
 * its limit, and asks the sources for results related to the best one.
 * The sources apply the permissions of their features; this facade only
 * requires a session.
 */
final readonly class OmnisearchFacade
{
    /** The results per kind. */
    public const int RESULTS = 5;

    /** The results of the kind when only one kind is searched. */
    public const int SINGLE_KIND_RESULTS = 10;

    /** The related results of the best one. */
    public const int RELATED = 3;

    /**
     * @param list<SearchSource> $sources the first source that searches a kind answers for it
     */
    public function __construct(
        private Security $security,
        private array $sources,
    ) {}

    /**
     * Searches the requested kinds; a kind requested twice is searched
     * once, with its first criteria. Several criteria of one kind are OR
     * groups: each is searched on its own, the results are combined by
     * what they open, keeping the better score, and ordered by score.
     * Their total is the largest total of a group or the number of
     * combined results, whichever is larger, since the sources do not
     * count the overlap. A kind the caller may not see answers empty, a
     * kind its source could not search as unavailable. Equal matches of
     * different kinds rank in the order of the kinds, member first.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function query(OmnisearchRequest $request): OmnisearchAnswer|QueryFailure
    {
        if ($this->security->principal()->isAnonymous()) {
            return new QueryDenied(true);
        }
        $queries = [];
        foreach ($request->kinds as $query) {
            $queries[$query->kind->value] ??= $query;
        }
        foreach ($queries as $query) {
            foreach ($query->criteria as $criteria) {
                if (count($criteria->words) + count($criteria->phrases) > QueryCriteria::MAX_TEXTS) {
                    return QueryRefused::TooManyTexts;
                }
            }
        }
        $limit = 1 === count($queries) ? self::SINGLE_KIND_RESULTS : self::RESULTS;

        /** @var list<array{KindQuery, list<SearchHit>, int, bool, ?Target}> $answers */
        $answers = [];
        $best = null;
        foreach ($queries as $query) {
            $kind = self::kind($query->kind);
            $source = $this->sourceOf($kind);
            $found = null === $source ? SearchSourceRefused::Unavailable : $this->searchKind($source, $kind, $query->criteria, $limit);
            if ($found instanceof SearchSourceFailure) {
                $answer = match (true) {
                    $found instanceof SearchSourceRefused => match ($found) {
                        SearchSourceRefused::Denied => [$query, [], 0, false, null],
                        SearchSourceRefused::Unavailable => [$query, [], 0, true, null],
                        SearchSourceRefused::InvalidDate => QueryRefused::InvalidDate,
                    },
                    $found instanceof UnknownFilter => new QueryUnknownFilter($query->kind, $found->name),
                };
                if ($answer instanceof QueryFailure) {
                    return $answer;
                }
                $answers[] = $answer;

                continue;
            }
            $answers[] = [$query, $found->hits, $found->total, false, $found->scope];
            $bestOfKind = self::bestOf($found->hits);
            if (null !== $bestOfKind && (null === $best || self::rank($bestOfKind, $best) < 0)) {
                $best = $bestOfKind;
            }
        }

        // Kinds ordered by their best result; kinds without results keep the requested order after them.
        $order = array_keys($answers);
        usort($order, static function (int $a, int $b) use ($answers): int {
            $bestOfA = self::bestOf($answers[$a][1]);
            $bestOfB = self::bestOf($answers[$b][1]);
            if (null === $bestOfA || null === $bestOfB) {
                return [null === $bestOfA, $a] <=> [null === $bestOfB, $b];
            }

            return self::rank($bestOfA, $bestOfB) ?: $a <=> $b;
        });

        return new OmnisearchAnswer(
            null === $best ? null : self::view($best),
            array_map(
                static fn (int $index): KindAnswer => new KindAnswer(
                    $answers[$index][0]->kind,
                    array_map(self::view(...), $answers[$index][1]),
                    $answers[$index][2],
                    $answers[$index][3],
                    null === $answers[$index][4] ? null : self::target($answers[$index][4]),
                ),
                $order,
            ),
            null === $best ? [] : array_map(self::view(...), $this->related($best)),
        );
    }

    private function sourceOf(Kind $kind): ?SearchSource
    {
        foreach ($this->sources as $source) {
            if (in_array($kind, $source->kinds(), true)) {
                return $source;
            }
        }

        return null;
    }

    /**
     * @param list<QueryCriteria> $groups
     */
    #[\NoDiscard]
    private function searchKind(SearchSource $source, Kind $kind, array $groups, int $limit): SearchHits|SearchSourceFailure
    {
        $known = $source->filters($kind);
        foreach ($groups as $criteria) {
            foreach ($criteria->filters as $filter) {
                if (!in_array($filter->name, $known, true)) {
                    return new UnknownFilter($filter->name);
                }
            }
        }
        if ([] === $groups) {
            return new SearchHits([], 0);
        }
        if (1 === count($groups)) {
            return $source->search($kind, self::criteria($groups[0]), $limit);
        }

        /** @var array<string, SearchHit> $union */
        $union = [];
        $total = 0;
        foreach ($groups as $criteria) {
            $found = $source->search($kind, self::criteria($criteria), $limit);
            if ($found instanceof SearchSourceFailure) {
                return $found;
            }
            $total = max($total, $found->total);
            foreach ($found->hits as $hit) {
                $key = $hit->target->key();
                if (!isset($union[$key]) || $hit->score->compare($union[$key]->score) < 0) {
                    $union[$key] = $hit;
                }
            }
        }
        $hits = array_values($union);
        usort($hits, static fn (SearchHit $a, SearchHit $b): int => $a->score->compare($b->score));

        return new SearchHits(array_slice($hits, 0, $limit), max($total, count($hits)));
    }

    /**
     * Results related to the best one from every source, up to RELATED; a
     * source that fails or denies adds none.
     *
     * @return list<SearchHit>
     */
    private function related(SearchHit $best): array
    {
        $related = [];
        foreach ($this->sources as $source) {
            $found = $source->related($best, self::RELATED - count($related));
            if ($found instanceof RelatedFailure) {
                continue;
            }
            array_push($related, ...$found);
            if (count($related) >= self::RELATED) {
                break;
            }
        }

        return array_slice($related, 0, self::RELATED);
    }

    /**
     * @param list<SearchHit> $hits
     */
    private static function bestOf(array $hits): ?SearchHit
    {
        $best = null;
        foreach ($hits as $hit) {
            if (null === $best || $hit->score->compare($best->score) < 0) {
                $best = $hit;
            }
        }

        return $best;
    }

    /**
     * Negative when a ranks before b. Recency only orders results of one
     * kind: across kinds, equal matches rank in the order of the kinds
     * (PRD 011), so a member found by name ranks before their Chargen.
     */
    private static function rank(SearchHit $a, SearchHit $b): int
    {
        if ($a->kind === $b->kind) {
            return $a->score->compare($b->score);
        }

        return $b->score->kind->value <=> $a->score->kind->value
            ?: $a->score->distance <=> $b->score->distance
            ?: self::order($a->kind) <=> self::order($b->kind);
    }

    private static function order(Kind $kind): int
    {
        return match ($kind) {
            Kind::Member => 0,
            Kind::Semester => 1,
            Kind::Charge => 2,
            Kind::Office => 3,
            Kind::File => 4,
        };
    }

    private static function criteria(QueryCriteria $criteria): SearchCriteria
    {
        return new SearchCriteria(
            $criteria->words,
            $criteria->phrases,
            $criteria->excluded,
            array_map(static fn (QueryFilter $filter): SearchFilter => new SearchFilter($filter->name, $filter->values, $filter->negated), $criteria->filters),
            array_map(static fn (QueryDate $date): DateRange => new DateRange(match ($date->field) {
                QueryDateField::Start => DateField::Start,
                QueryDateField::End => DateField::End,
                QueryDateField::Uploaded => DateField::Uploaded,
                QueryDateField::Changed => DateField::Changed,
            }, $date->from, $date->to), $criteria->dates),
            null === $criteria->sort ? null : new SearchSort($criteria->sort->field, $criteria->sort->descending),
        );
    }

    private static function kind(ResultKind $kind): Kind
    {
        return match ($kind) {
            ResultKind::Member => Kind::Member,
            ResultKind::Semester => Kind::Semester,
            ResultKind::Charge => Kind::Charge,
            ResultKind::Office => Kind::Office,
            ResultKind::File => Kind::File,
        };
    }

    private static function view(SearchHit $hit): ResultView
    {
        return new ResultView(
            match ($hit->kind) {
                Kind::Member => ResultKind::Member,
                Kind::Semester => ResultKind::Semester,
                Kind::Charge => ResultKind::Charge,
                Kind::Office => ResultKind::Office,
                Kind::File => ResultKind::File,
            },
            $hit->title,
            array_map(static fn (SearchDetail $detail): ResultDetail => new ResultDetail(match ($detail->type) {
                DetailType::Text => ResultDetailType::Text,
                DetailType::Date => ResultDetailType::Date,
                DetailType::Period => ResultDetailType::Period,
                DetailType::Flag => ResultDetailType::Flag,
            }, $detail->value, $detail->highlights), $hit->details),
            $hit->highlights,
            $hit->score,
            self::target($hit->target),
        );
    }

    private static function target(Target $target): ResultTarget
    {
        return new ResultTarget(match ($target->type) {
            TargetType::Member => ResultTargetType::Member,
            TargetType::Semester => ResultTargetType::Semester,
            TargetType::Assignment => ResultTargetType::Assignment,
            TargetType::Directory => ResultTargetType::Directory,
            TargetType::File => ResultTargetType::File,
        }, $target->id, $target->directoryId, $target->semesterId, $target->positionId, $target->memberId);
    }
}
