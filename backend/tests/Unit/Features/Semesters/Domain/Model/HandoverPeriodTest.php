<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Semesters\Domain\Model;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Semesters\Domain\Model\HandoverPeriod;
use Kcms\Features\Semesters\Domain\Model\ParseHandoverPeriodFailure;
use PHPUnit\Framework\TestCase;

/**
 * The handover period lies between 0 and 90 days and widens a day into
 * the range whose semesters grant their positions on it (PRD 005).
 *
 * @internal
 *
 * @coversNothing
 */
final class HandoverPeriodTest extends TestCase
{
    public function testThePeriodLiesBetween0And90Days(): void
    {
        self::assertSame(ParseHandoverPeriodFailure::OutOfRange, HandoverPeriod::parse(-1));
        self::assertSame(ParseHandoverPeriodFailure::OutOfRange, HandoverPeriod::parse(91));
        self::assertSame(0, self::period(0)->days);
        self::assertSame(90, self::period(90)->days);
        self::assertSame(28, self::period(HandoverPeriod::DEFAULT_DAYS)->days);
    }

    public function testThePeriodWidensTheDayOnBothSides(): void
    {
        self::assertSame(['2027-03-04', '2027-04-29'], self::period(28)->around('2027-04-01'));
        self::assertSame(['2028-02-29', '2028-03-02'], self::period(1)->around('2028-03-01'), 'A leap day counts.');
        self::assertSame(['2026-12-31', '2027-01-02'], self::period(1)->around('2027-01-01'));
    }

    public function testNoPeriodLeavesTheDay(): void
    {
        self::assertSame(['2027-04-01', '2027-04-01'], self::period(0)->around('2027-04-01'));
    }

    public function testAMalformedDayIsABug(): void
    {
        $this->expectException(Unrecoverable::class);

        self::period(28)->around('2027-02-30');
    }

    private static function period(int $days): HandoverPeriod
    {
        $period = HandoverPeriod::parse($days);
        self::assertInstanceOf(HandoverPeriod::class, $period);

        return $period;
    }
}
