<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\TextMatching;

use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Core\TextMatching\PublicApi\Score;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class ScoreTest extends TestCase
{
    public function testRanksByKindThenDistanceThenRecency(): void
    {
        $expected = [
            'exact' => new Score(MatchKind::Exact),
            'starts, newer' => new Score(MatchKind::AllWordStarts, recency: '2025-04-01'),
            'starts, older' => new Score(MatchKind::AllWordStarts, recency: '2024-10-01'),
            'starts, no recency' => new Score(MatchKind::AllWordStarts),
            'contained' => new Score(MatchKind::AllContained, recency: '2020-01-01'),
            'path only' => new Score(MatchKind::PathOnly),
            'guess, close, older' => new Score(MatchKind::Guess, 1, '2020-01-01'),
            'guess, far, newer' => new Score(MatchKind::Guess, 3, '2025-01-01'),
        ];

        self::assertSame(array_keys($expected), self::ranked(array_reverse($expected, true)));
    }

    public function testEqualScoresCompareAsZero(): void
    {
        $a = new Score(MatchKind::Guess, 2, '2024-01-01');
        $b = new Score(MatchKind::Guess, 2, '2024-01-01');

        self::assertSame(0, $a->compare($b));
        self::assertSame(0, new Score(MatchKind::Exact)->compare(new Score(MatchKind::Exact)));
    }

    public function testCompareIsAntisymmetric(): void
    {
        $better = new Score(MatchKind::AllContained, recency: '2025-01-01');
        $worse = new Score(MatchKind::AllContained, recency: '2024-01-01');

        self::assertLessThan(0, $better->compare($worse));
        self::assertGreaterThan(0, $worse->compare($better));
    }

    public function testValueNeverContradictsCompare(): void
    {
        $scores = [
            new Score(MatchKind::Exact),
            new Score(MatchKind::AllWordStarts, recency: '2025-01-01'),
            new Score(MatchKind::AllWordStarts),
            new Score(MatchKind::AllContained),
            new Score(MatchKind::PathOnly),
            new Score(MatchKind::Guess),
            new Score(MatchKind::Guess, 1),
            new Score(MatchKind::Guess, 99),
            new Score(MatchKind::Guess, 500),
        ];
        foreach ($scores as $a) {
            foreach ($scores as $b) {
                if ($a->compare($b) < 0) {
                    self::assertGreaterThanOrEqual($b->value(), $a->value());
                }
            }
        }

        self::assertSame(5.0, new Score(MatchKind::Exact)->value());
        self::assertSame(0.99, new Score(MatchKind::Guess, 1)->value());
        self::assertGreaterThan(new Score(MatchKind::Guess, 99)->value(), new Score(MatchKind::PathOnly)->value());
    }

    /**
     * @param array<string, Score> $scores
     *
     * @return list<string> the keys, best score first
     */
    private static function ranked(array $scores): array
    {
        uasort($scores, static fn (Score $a, Score $b): int => $a->compare($b));

        return array_keys($scores);
    }
}
