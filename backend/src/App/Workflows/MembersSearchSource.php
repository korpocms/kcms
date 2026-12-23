<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\TextMatching\PublicApi\TextNormalizer;
use Kcms\Features\Members\Domain\PublicApi\MemberHit;
use Kcms\Features\Members\Domain\PublicApi\MemberQuery;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MemberSortField;
use Kcms\Features\Members\Domain\PublicApi\MemberStatusFilter;
use Kcms\Features\Members\Domain\PublicApi\SearchMembersDenied;
use Kcms\Features\Members\Domain\PublicApi\SearchMembersFailure;
use Kcms\Features\Members\Domain\PublicApi\SearchMembersUnavailable;
use Kcms\Features\Members\Domain\PublicApi\StatusGroupsFailure;
use Kcms\Features\Members\Domain\PublicApi\StatusView;
use Kcms\Features\Omnisearch\Domain\Extensions\DetailFlag;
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
 * The members of the Members feature for the global search. Members
 * decides who sees whom, as in the directory: every logged-in user, those
 * who left or died only with members.view.
 */
final readonly class MembersSearchSource implements SearchSource
{
    public function __construct(private MembersFacade $members) {}

    public function kinds(): array
    {
        return [Kind::Member];
    }

    public function filters(Kind $kind): array
    {
        return ['status'];
    }

    #[\NoDiscard]
    public function search(Kind $kind, SearchCriteria $criteria, int $limit): SearchHits|SearchSourceFailure
    {
        if ([] !== $criteria->dates) {
            return new UnknownFilter($criteria->dates[0]->field->value);
        }
        $statuses = self::statuses($criteria);
        if (null === $statuses) {
            return new SearchHits([], 0);
        }
        $page = $this->members->search(new MemberQuery(
            $criteria->words,
            $criteria->phrases,
            $criteria->excluded,
            $statuses,
            match ($criteria->sort?->field) {
                'name' => MemberSortField::Name,
                'status' => MemberSortField::Status,
                default => MemberSortField::Relevance,
            },
            $criteria->sort->descending ?? false,
            0,
            $limit,
        ));
        if ($page instanceof SearchMembersFailure) {
            return match (true) {
                $page instanceof SearchMembersDenied => SearchSourceRefused::Denied,
                $page instanceof SearchMembersUnavailable => SearchSourceRefused::Unavailable,
            };
        }
        $statusNames = $this->statusNames();

        return new SearchHits(
            array_map(static fn (MemberHit $member): SearchHit => new SearchHit(
                Kind::Member,
                $member->firstName.' '.$member->lastName,
                self::details($member, $statusNames),
                $member->highlights,
                $member->score,
                Target::member($member->id),
            ), $page->members),
            $page->total,
        );
    }

    public function related(SearchHit $of, int $limit): array
    {
        return [];
    }

    /**
     * The status filter of the criteria, or null when no member can match.
     * A member has one status, so positive filters intersect; negated ones
     * remove their values from them, or, alone, exclude their union.
     */
    private static function statuses(SearchCriteria $criteria): ?MemberStatusFilter
    {
        $positive = null;
        $negated = [];
        foreach ($criteria->filters as $filter) {
            $values = [];
            foreach ($filter->values as $value) {
                $values[TextNormalizer::normalize($value)] = $value;
            }
            if ($filter->negated) {
                $negated += $values;
            } else {
                $positive = null === $positive ? $values : array_intersect_key($positive, $values);
            }
        }
        if (null === $positive) {
            return [] === $negated ? new MemberStatusFilter() : new MemberStatusFilter(array_values($negated), negated: true);
        }
        $names = array_values(array_diff_key($positive, $negated));

        return [] === $names ? null : new MemberStatusFilter($names);
    }

    /**
     * The names of the statuses by ID; empty when they cannot be read, so
     * results show no status.
     *
     * @return array<string, string>
     */
    private function statusNames(): array
    {
        $statuses = $this->members->statusGroups();
        if ($statuses instanceof StatusGroupsFailure) {
            return [];
        }

        return array_column(array_map(static fn (StatusView $status): array => [$status->id, $status->displayName], $statuses), 1, 0);
    }

    /**
     * The nickname with its matched parts, the status today, and whether the member died or left.
     *
     * @param array<string, string> $statusNames
     *
     * @return list<SearchDetail>
     */
    private static function details(MemberHit $member, array $statusNames): array
    {
        $details = [];
        if (null !== $member->nickname && '' !== $member->nickname) {
            $details[] = SearchDetail::text($member->nickname, $member->nicknameHighlights);
        }
        if (null !== $member->currentStatusId && isset($statusNames[$member->currentStatusId])) {
            $details[] = SearchDetail::text($statusNames[$member->currentStatusId]);
        }
        if (null !== $member->diedAt) {
            $details[] = SearchDetail::flag(DetailFlag::Died);
        } elseif (null !== $member->leftAt) {
            $details[] = SearchDetail::flag(DetailFlag::Left);
        }

        return $details;
    }
}
