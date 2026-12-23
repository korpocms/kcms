<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Omnisearch\Domain\PublicApi;

use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Core\TextMatching\PublicApi\Score;
use Kcms\Features\Omnisearch\Domain\Extensions\Kind;
use Kcms\Features\Omnisearch\Domain\Extensions\RelatedFailure;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchCriteria;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchDetail;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchHit;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchHits;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSource;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSourceFailure;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSourceRefused;
use Kcms\Features\Omnisearch\Domain\Extensions\Target;
use Kcms\Features\Omnisearch\Domain\Extensions\UnknownFilter;
use Kcms\Features\Omnisearch\Domain\PublicApi\KindAnswer;
use Kcms\Features\Omnisearch\Domain\PublicApi\KindQuery;
use Kcms\Features\Omnisearch\Domain\PublicApi\OmnisearchAnswer;
use Kcms\Features\Omnisearch\Domain\PublicApi\OmnisearchFacade;
use Kcms\Features\Omnisearch\Domain\PublicApi\OmnisearchRequest;
use Kcms\Features\Omnisearch\Domain\PublicApi\QueryCriteria;
use Kcms\Features\Omnisearch\Domain\PublicApi\QueryDenied;
use Kcms\Features\Omnisearch\Domain\PublicApi\QueryFilter;
use Kcms\Features\Omnisearch\Domain\PublicApi\QueryRefused;
use Kcms\Features\Omnisearch\Domain\PublicApi\QueryUnknownFilter;
use Kcms\Features\Omnisearch\Domain\PublicApi\ResultDetail;
use Kcms\Features\Omnisearch\Domain\PublicApi\ResultDetailType;
use Kcms\Features\Omnisearch\Domain\PublicApi\ResultKind;
use Kcms\Features\Omnisearch\Domain\PublicApi\ResultTargetType;
use Kcms\Features\Omnisearch\Domain\PublicApi\ResultView;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * How the global search combines its sources: the best result, the limits
 * and totals per kind, kinds the caller may not see or that fail, unknown
 * filters, OR groups, and related results.
 *
 * @internal
 *
 * @coversNothing
 */
final class OmnisearchFacadeTest extends TestCase
{
    public function testTheBestResultOfAllKindsComesFirstAndKindsFollowTheirBest(): void
    {
        $members = new FakeSource([Kind::Member], [self::hit(Kind::Member, 'Paula Weber', MatchKind::AllContained, 'm-1')], 1);
        $files = new FakeSource([Kind::File], [self::hit(Kind::File, 'Weber.pdf', MatchKind::Exact, 'f-1')], 7);

        $answer = $this->query([$members, $files], [Kind::Member, Kind::File]);

        self::assertSame('Weber.pdf', $answer->best?->title);
        self::assertSame([ResultKind::File, ResultKind::Member], array_map(static fn (KindAnswer $kind): ResultKind => $kind->kind, $answer->kinds));
        self::assertSame([7, 1], array_map(static fn (KindAnswer $kind): int => $kind->total, $answer->kinds));
        self::assertSame(ResultTargetType::File, $answer->best->target->type);
        self::assertSame('f-1', $answer->best->target->id);
        self::assertSame(ResultDetailType::Text, $answer->best->details[0]->type);
    }

    public function testATextDetailKeepsItsHighlights(): void
    {
        $hit = new SearchHit(Kind::Member, 'Paula Weber', [SearchDetail::text('Fuxmajor', [[0, 3]]), SearchDetail::date('2026-01-01')], [], new Score(MatchKind::AllWordStarts), Target::member('m-1'));

        $details = $this->query([new FakeSource([Kind::Member], [$hit], 1)], [Kind::Member])->best?->details;

        self::assertSame([[ResultDetailType::Text, 'Fuxmajor', [[0, 3]]], [ResultDetailType::Date, '2026-01-01', []]], array_map(
            static fn (ResultDetail $detail): array => [$detail->type, $detail->value, $detail->highlights],
            $details ?? [],
        ));
    }

    public function testEqualMatchesOfDifferentKindsRankInTheOrderOfTheKinds(): void
    {
        $members = new FakeSource([Kind::Member], [self::hit(Kind::Member, 'Paula Weber', MatchKind::AllWordStarts, 'm-1')], 1);
        $charges = new FakeSource([Kind::Charge], [new SearchHit(Kind::Charge, 'Senior WS 2025/26', [], [], new Score(MatchKind::AllWordStarts, 0, '2025-10-01'), Target::assignment('s-1', 'p-1', 'm-1'))], 1);

        $answer = $this->query([$charges, $members], [Kind::Charge, Kind::Member]);

        self::assertSame('Paula Weber', $answer->best?->title, 'Recency orders only results of one kind.');
        self::assertSame([ResultKind::Member, ResultKind::Charge], array_map(static fn (KindAnswer $kind): ResultKind => $kind->kind, $answer->kinds));
    }

    public function testEachKindHasFiveResultsAndASingleKindTen(): void
    {
        $members = new FakeSource([Kind::Member], [], 0);
        $files = new FakeSource([Kind::File], [], 0);

        $this->query([$members, $files], [Kind::Member, Kind::File]);
        self::assertSame([OmnisearchFacade::RESULTS], $members->limits);

        $this->query([$members, $files], [Kind::Member]);
        self::assertSame([OmnisearchFacade::RESULTS, OmnisearchFacade::SINGLE_KIND_RESULTS], $members->limits);
    }

    public function testAKindRequestedTwiceIsSearchedOnce(): void
    {
        $members = new FakeSource([Kind::Member], [], 0);

        $answer = $this->query([$members], [Kind::Member, Kind::Member]);

        self::assertCount(1, $answer->kinds);
        self::assertSame([OmnisearchFacade::SINGLE_KIND_RESULTS], $members->limits);
    }

    public function testAKindTheCallerMayNotSeeIsEmptyAndOneThatFailsIsUnavailable(): void
    {
        $charges = new FakeSource([Kind::Charge], [], 0, SearchSourceRefused::Denied);
        $files = new FakeSource([Kind::File], [], 0, SearchSourceRefused::Unavailable);
        $members = new FakeSource([Kind::Member], [self::hit(Kind::Member, 'Paula Weber', MatchKind::Exact, 'm-1')], 1);

        $answer = $this->query([$charges, $files, $members], [Kind::Charge, Kind::File, Kind::Member]);

        self::assertEquals([
            new KindAnswer(ResultKind::Member, [$answer->best ?? self::fail('A best result')], 1, false),
            new KindAnswer(ResultKind::Charge, [], 0, false),
            new KindAnswer(ResultKind::File, [], 0, true),
        ], $answer->kinds);
    }

    public function testAFilterTheSourceDoesNotUnderstandIsRefused(): void
    {
        $members = new FakeSource([Kind::Member], [], 0);
        $facade = new OmnisearchFacade(self::session(), [$members]);

        $answer = $facade->query(new OmnisearchRequest([new KindQuery(ResultKind::Member, [new QueryCriteria(['Weber'], filters: [new QueryFilter('folder', ['Vorstand'])])])]));

        self::assertEquals(new QueryUnknownFilter(ResultKind::Member, 'folder'), $answer);
        self::assertSame([], $members->limits, 'The source is not asked.');

        $refusing = new FakeSource([Kind::Semester], [], 0, new UnknownFilter('uploaded'));
        self::assertEquals(
            new QueryUnknownFilter(ResultKind::Semester, 'uploaded'),
            new OmnisearchFacade(self::session(), [$refusing])->query(new OmnisearchRequest([new KindQuery(ResultKind::Semester, [new QueryCriteria(['2025'])])])),
        );
    }

    public function testTooManyWordsOrAnInvalidDateAreRefused(): void
    {
        $facade = new OmnisearchFacade(self::session(), [new FakeSource([Kind::File], [], 0, SearchSourceRefused::InvalidDate)]);

        self::assertSame(QueryRefused::TooManyTexts, $facade->query(new OmnisearchRequest([new KindQuery(ResultKind::File, [new QueryCriteria(array_fill(0, 6, 'w'), array_fill(0, 5, 'p'))])])));
        self::assertSame(QueryRefused::InvalidDate, $facade->query(new OmnisearchRequest([new KindQuery(ResultKind::File, [new QueryCriteria(['w'])])])));
    }

    public function testAnAnonymousCallerIsDenied(): void
    {
        $facade = new OmnisearchFacade(new Security(new NullLogger()), [new FakeSource([Kind::Member], [], 0)]);

        self::assertEquals(new QueryDenied(true), $facade->query(new OmnisearchRequest([new KindQuery(ResultKind::Member, [new QueryCriteria(['Weber'])])])));
    }

    public function testOrGroupsAreCombinedByTargetKeepingTheBetterScore(): void
    {
        $members = new FakeSource([Kind::Member], [], 0);
        $members->answers = [
            new SearchHits([self::hit(Kind::Member, 'Paula Weber', MatchKind::AllContained, 'm-1'), self::hit(Kind::Member, 'Karl Weber', MatchKind::AllContained, 'm-2')], 12),
            new SearchHits([self::hit(Kind::Member, 'Paula Weber', MatchKind::Exact, 'm-1'), self::hit(Kind::Member, 'Otto Müller', MatchKind::AllWordStarts, 'm-3')], 2),
        ];

        $answer = new OmnisearchFacade(self::session(), [$members])->query(new OmnisearchRequest([
            new KindQuery(ResultKind::Member, [new QueryCriteria(['Weber']), new QueryCriteria(['Müller'])]),
        ]));

        self::assertInstanceOf(OmnisearchAnswer::class, $answer);
        self::assertSame(['Paula Weber', 'Otto Müller', 'Karl Weber'], array_map(static fn (ResultView $result): string => $result->title, $answer->kinds[0]->results));
        self::assertSame(MatchKind::Exact, $answer->kinds[0]->results[0]->score->kind);
        self::assertSame(12, $answer->kinds[0]->total, 'The largest total of a group, since the overlap is unknown.');
    }

    public function testRelatedResultsOfTheBestAreCutToThree(): void
    {
        $best = self::hit(Kind::Member, 'Paula Weber', MatchKind::Exact, 'm-1');
        $members = new FakeSource([Kind::Member], [$best], 1);
        $charges = new FakeSource([Kind::Charge, Kind::Office], [], 0);
        $charges->relatedHits = array_map(static fn (int $i): SearchHit => self::hit(Kind::Charge, "Senior {$i}", MatchKind::AllWordStarts, "a-{$i}"), range(1, 5));
        $failing = new FakeSource([Kind::File], [], 0);
        $failing->relatedHits = RelatedFailure::Unavailable;

        $answer = $this->query([$failing, $members, $charges], [Kind::Member]);

        self::assertSame(['Senior 1', 'Senior 2', 'Senior 3'], array_map(static fn (ResultView $result): string => $result->title, $answer->related));
        self::assertSame([$best], $charges->relatedOf);
    }

    public function testNothingFoundHasNoBestAndNoRelatedResults(): void
    {
        $charges = new FakeSource([Kind::Charge], [], 0);
        $charges->relatedHits = [self::hit(Kind::Charge, 'Senior', MatchKind::Exact, 'a-1')];

        $answer = $this->query([$charges], [Kind::Charge]);

        self::assertNull($answer->best);
        self::assertSame([], $answer->related);
        self::assertSame([], $charges->relatedOf);
    }

    /**
     * @param list<SearchSource> $sources
     * @param list<Kind>         $kinds
     */
    private function query(array $sources, array $kinds): OmnisearchAnswer
    {
        $answer = new OmnisearchFacade(self::session(), $sources)->query(new OmnisearchRequest(array_map(
            static fn (Kind $kind): KindQuery => new KindQuery(ResultKind::from($kind->value), [new QueryCriteria(['Weber'])]),
            $kinds,
        )));
        self::assertInstanceOf(OmnisearchAnswer::class, $answer);

        return $answer;
    }

    private static function session(): Security
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), []));

        return $security;
    }

    private static function hit(Kind $kind, string $title, MatchKind $match, string $id): SearchHit
    {
        return new SearchHit($kind, $title, [SearchDetail::text('Detail')], [], new Score($match), Kind::Member === $kind ? Target::member($id) : Target::file($id, 'd-1'));
    }
}

/**
 * A source that answers what the test gives it and records how it was
 * asked.
 *
 * @internal
 */
final class FakeSource implements SearchSource
{
    /** @var list<int> */
    public array $limits = [];

    /** @var list<SearchHits> answers to give in turn, before the fixed answer */
    public array $answers = [];

    /** @var list<SearchHit>|RelatedFailure */
    public array|RelatedFailure $relatedHits = [];

    /** @var list<SearchHit> */
    public array $relatedOf = [];

    /**
     * @param list<Kind>      $kinds
     * @param list<SearchHit> $hits
     */
    public function __construct(
        private readonly array $kinds,
        private readonly array $hits,
        private readonly int $total,
        private readonly ?SearchSourceFailure $failure = null,
    ) {}

    public function kinds(): array
    {
        return $this->kinds;
    }

    public function filters(Kind $kind): array
    {
        return ['status'];
    }

    #[\NoDiscard]
    public function search(Kind $kind, SearchCriteria $criteria, int $limit): SearchHits|SearchSourceFailure
    {
        $this->limits[] = $limit;
        if (null !== $this->failure) {
            return $this->failure;
        }

        return array_shift($this->answers) ?? new SearchHits(array_slice($this->hits, 0, $limit), $this->total);
    }

    #[\NoDiscard]
    public function related(SearchHit $of, int $limit): array|RelatedFailure
    {
        $this->relatedOf[] = $of;

        return $this->relatedHits;
    }
}
