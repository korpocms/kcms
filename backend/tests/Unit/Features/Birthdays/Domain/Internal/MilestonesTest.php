<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Birthdays\Domain\Internal;

use Kcms\Features\Birthdays\Domain\Extensions\BirthDateEntry;
use Kcms\Features\Birthdays\Domain\Internal\Milestones;
use Kcms\Features\Birthdays\Domain\Model\Birthday;
use PHPUnit\Framework\TestCase;

/**
 * Which birthdays count, and on which day they fall.
 *
 * @internal
 *
 * @coversNothing
 */
final class MilestonesTest extends TestCase
{
    public function testEveryTenthTo50EveryFifthTo80ThenEveryYear(): void
    {
        $milestones = array_values(array_filter(range(0, 90), Milestones::isMilestone(...)));

        self::assertSame([30, 40, 50, 55, 60, 65, 70, 75, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90], $milestones);
    }

    public function testOnlyMilestonesInTheRangeAreListedOldestFirst(): void
    {
        $members = [
            new BirthDateEntry('m-1', 'Karl Fünfzig', '1977-03-10'),
            new BirthDateEntry('m-2', 'Otto Achtzig', '1946-11-02'),
            new BirthDateEntry('m-3', 'Fritz Einundfünfzig', '1975-05-05'),
        ];

        self::assertEquals(
            [new Birthday('m-2', 'Otto Achtzig', '2026-11-02', 80), new Birthday('m-1', 'Karl Fünfzig', '2027-03-10', 50)],
            Milestones::between($members, '2026-10-01', '2027-03-11'),
        );
        self::assertEquals(
            [new Birthday('m-2', 'Otto Achtzig', '2026-11-02', 80)],
            Milestones::between($members, '2026-10-01', '2027-03-10'),
            'The range ends before to.',
        );
    }

    public function testThe29thOfFebruaryFallsOnThe28thInOtherYears(): void
    {
        self::assertEquals(
            [new Birthday('m-1', 'Lea Schaltjahr', '1990-02-28', 30)],
            Milestones::between([new BirthDateEntry('m-1', 'Lea Schaltjahr', '1960-02-29')], '1990-01-01', '1991-01-01'),
        );
    }

    public function testAllListsEveryBirthdayAcrossTheYearEnd(): void
    {
        $members = [
            new BirthDateEntry('m-1', 'Paul Dezember', '2001-12-30'),
            new BirthDateEntry('m-2', 'Jan Januar', '2003-01-02'),
        ];

        self::assertEquals(
            [new Birthday('m-1', 'Paul Dezember', '2026-12-30', 25), new Birthday('m-2', 'Jan Januar', '2027-01-02', 24)],
            Milestones::between($members, '2026-12-20', '2027-01-10', false),
        );
        self::assertSame([], Milestones::between($members, '2026-12-20', '2027-01-10'));
    }

    public function testAllListsThe29thOfFebruaryOnThe28thInOtherYears(): void
    {
        self::assertEquals(
            [new Birthday('m-1', 'Lea Schaltjahr', '2027-02-28', 27), new Birthday('m-1', 'Lea Schaltjahr', '2028-02-29', 28)],
            Milestones::between([new BirthDateEntry('m-1', 'Lea Schaltjahr', '2000-02-29')], '2027-01-01', '2029-01-01', false),
        );
    }

    public function testAllLeavesOutTheDayOfBirth(): void
    {
        self::assertSame([], Milestones::between([new BirthDateEntry('m-1', 'Ida Neu', '2026-12-24')], '2026-12-01', '2027-01-01', false));
    }
}
