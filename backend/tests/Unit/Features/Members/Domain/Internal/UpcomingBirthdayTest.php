<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Members\Domain\Internal;

use Kcms\Features\Members\Domain\Internal\UpcomingBirthday;
use PHPUnit\Framework\TestCase;

/**
 * Which birthdays count as coming up on the people page.
 *
 * @internal
 *
 * @coversNothing
 */
final class UpcomingBirthdayTest extends TestCase
{
    public function testTodayAndTheNextSixDaysCount(): void
    {
        self::assertSame('2026-12-22', UpcomingBirthday::within('1990-12-22', '2026-12-22'));
        self::assertSame('2026-12-28', UpcomingBirthday::within('1990-12-28', '2026-12-22'));
        self::assertNull(UpcomingBirthday::within('1990-12-29', '2026-12-22'));
        self::assertNull(UpcomingBirthday::within('1990-12-21', '2026-12-22'));
    }

    public function testTheWeekReachesIntoTheNextYear(): void
    {
        self::assertSame('2027-01-02', UpcomingBirthday::within('1990-01-02', '2026-12-28'));
    }

    public function testThe29thOfFebruaryFallsOnThe28thInOtherYears(): void
    {
        self::assertSame('2027-02-28', UpcomingBirthday::within('2004-02-29', '2027-02-25'));
        self::assertSame('2028-02-29', UpcomingBirthday::within('2004-02-29', '2028-02-25'));
    }
}
