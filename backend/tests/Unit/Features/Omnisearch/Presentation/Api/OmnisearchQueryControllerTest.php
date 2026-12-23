<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Omnisearch\Presentation\Api;

use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Core\TextMatching\PublicApi\Score;
use Kcms\Features\Omnisearch\Domain\Extensions\Kind;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchCriteria;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchDetail;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchHit;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchHits;
use Kcms\Features\Omnisearch\Domain\Extensions\SearchSource;
use Kcms\Features\Omnisearch\Domain\Extensions\Target;
use Kcms\Features\Omnisearch\Domain\PublicApi\OmnisearchFacade;
use Kcms\Features\Omnisearch\Presentation\Api\Controllers\OmnisearchQueryController;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * How v1/omnisearch.query answers carry the kind of match and the
 * highlights of a text detail.
 *
 * @internal
 *
 * @coversNothing
 */
final class OmnisearchQueryControllerTest extends TestCase
{
    public function testOnlyAGuessIsGuessedInTheBestTheKindsAndTheRelatedResults(): void
    {
        $body = self::answer([
            self::hit('Anna Weber', MatchKind::AllContained, 'm-2', SearchDetail::text('Fux')),
            self::hit('Paula Weber', MatchKind::Guess, 'm-1', SearchDetail::text('Fux')),
        ], [self::hit('Senior', MatchKind::Exact, 'm-3', SearchDetail::date('2026-01-01'))]);

        $best = $body['best'];
        self::assertNotNull($best);
        self::assertSame('Anna Weber', $best['title']);
        self::assertFalse($best['guessed']);
        self::assertSame([['Anna Weber', false], ['Paula Weber', true]], array_map(
            static fn (array $result): array => [$result['title'], $result['guessed']],
            $body['kinds'][0]['results'],
        ));
        self::assertSame([false], array_column($body['related'], 'guessed'));
    }

    public function testATextDetailCarriesItsHighlightsAndOtherDetailsNone(): void
    {
        $body = self::answer([self::hit('Paula Weber', MatchKind::AllWordStarts, 'm-1', SearchDetail::text('Fuxmajor', [[0, 3]]), SearchDetail::date('2026-01-01'))], []);

        self::assertSame(
            [['type' => 'text', 'value' => 'Fuxmajor', 'highlights' => [[0, 3]]], ['type' => 'date', 'value' => '2026-01-01', 'highlights' => []]],
            $body['best']['details'] ?? null,
        );
    }

    /**
     * The answer to a search for members whose source finds the hits,
     * with the related ones for the best.
     *
     * @param list<SearchHit> $hits
     * @param list<SearchHit> $related
     *
     * @return array{best: null|array{title: string, guessed: bool, details: list<array<string, mixed>>}, kinds: list<array{results: list<array{title: string, guessed: bool}>}>, related: list<array{guessed: bool}>}
     */
    private static function answer(array $hits, array $related): array
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), []));
        $controller = new OmnisearchQueryController(new OmnisearchFacade($security, [new FixedSource($hits, $related)]));
        $body = ['kinds' => [['kind' => 'member', 'criteria' => [['words' => ['Weber'], 'phrases' => [], 'excluded' => [], 'filters' => [], 'dates' => []]]]]];

        $response = $controller->handle(new Request('POST', '/api/v1/omnisearch.query', ['content-type' => 'application/json'], json_encode($body, JSON_THROW_ON_ERROR)));

        /** @var array{best: null|array{title: string, guessed: bool, details: list<array<string, mixed>>}, kinds: list<array{results: list<array{title: string, guessed: bool}>}>, related: list<array{guessed: bool}>} $answer */
        $answer = json_decode($response->body, true, 512, JSON_THROW_ON_ERROR);
        self::assertSame(200, $response->status);

        return $answer;
    }

    private static function hit(string $title, MatchKind $match, string $id, SearchDetail ...$details): SearchHit
    {
        return new SearchHit(Kind::Member, $title, array_values($details), [], new Score($match, MatchKind::Guess === $match ? 1 : 0), Target::member($id));
    }
}

/**
 * A member source that finds the same hits for every criteria.
 *
 * @internal
 */
final readonly class FixedSource implements SearchSource
{
    /**
     * @param list<SearchHit> $hits
     * @param list<SearchHit> $related
     */
    public function __construct(private array $hits, private array $related) {}

    public function kinds(): array
    {
        return [Kind::Member];
    }

    public function filters(Kind $kind): array
    {
        return [];
    }

    #[\NoDiscard]
    public function search(Kind $kind, SearchCriteria $criteria, int $limit): SearchHits
    {
        return new SearchHits($this->hits, count($this->hits));
    }

    #[\NoDiscard]
    public function related(SearchHit $of, int $limit): array
    {
        return $this->related;
    }
}
