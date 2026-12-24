<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\System\Domain\PublicApi;

use Kcms\Features\System\Domain\PublicApi\HealthRange;
use Kcms\Features\System\Domain\PublicApi\HealthRangeProblem;
use Kcms\Features\System\Domain\PublicApi\HealthRangeRejected;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The range of the Health page of ADR 045.
 *
 * @internal
 *
 * @coversNothing
 */
final class HealthRangeTest extends TestCase
{
    public function testWholeHoursInAnyOffsetBecomeUtc(): void
    {
        $range = HealthRange::of('2026-12-23T10:00:00+01:00', '2026-12-23t12:00:00.000z');

        self::assertInstanceOf(HealthRange::class, $range);
        self::assertSame('2026-12-23T09:00:00+00:00', $range->from->format(\DateTimeInterface::ATOM));
        self::assertSame('2026-12-23T12:00:00+00:00', $range->to->format(\DateTimeInterface::ATOM));
    }

    public function testNinetyDaysAreAllowed(): void
    {
        self::assertInstanceOf(HealthRange::class, HealthRange::of('2026-09-24T00:00:00Z', '2026-12-23T00:00:00Z'));
    }

    /**
     * @param list<HealthRangeProblem> $problems
     */
    #[DataProvider('refusedRanges')]
    public function testARefusedRangeNamesEveryProblem(string $from, string $to, array $problems): void
    {
        $range = HealthRange::of($from, $to);

        self::assertInstanceOf(HealthRangeRejected::class, $range);
        self::assertSame($problems, $range->problems);
    }

    /**
     * @return iterable<string, array{string, string, list<HealthRangeProblem>}>
     */
    public static function refusedRanges(): iterable
    {
        yield 'no times' => ['yesterday', '2026-12-23', [HealthRangeProblem::FromInvalid, HealthRangeProblem::ToInvalid]];

        yield 'not whole hours' => ['2026-12-23T09:30:00Z', '2026-12-23T10:00:00.5Z', [HealthRangeProblem::FromNotWholeHour, HealthRangeProblem::ToNotWholeHour]];

        yield 'an offset that is no whole hour in UTC' => ['2026-12-23T10:00:00+05:30', '2026-12-23T12:00:00Z', [HealthRangeProblem::FromNotWholeHour]];

        yield 'empty' => ['2026-12-23T10:00:00Z', '2026-12-23T10:00:00Z', [HealthRangeProblem::ToNotAfterFrom]];

        yield 'backwards' => ['2026-12-23T10:00:00Z', '2026-12-23T09:00:00Z', [HealthRangeProblem::ToNotAfterFrom]];

        yield 'longer than 90 days' => ['2026-09-23T23:00:00Z', '2026-12-23T00:00:00Z', [HealthRangeProblem::TooLong]];
    }
}
