<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Semesters\Domain\Model;

use Kcms\Features\Semesters\Domain\Model\Semester;
use PHPUnit\Framework\TestCase;

/**
 * A semester lasts from its start until the next semester starts; the
 * newest one is open.
 *
 * @internal
 *
 * @coversNothing
 */
final class SemesterTest extends TestCase
{
    public function testASemesterEndsTheDayBeforeTheNextStarts(): void
    {
        self::assertSame('2027-03-31', new Semester('ws', 'WS 2026/27', '2026-10-01', '2027-04-01')->endsOn());
        self::assertSame('2028-02-29', new Semester('ws', 'WS 2027/28', '2027-10-01', '2028-03-01')->endsOn(), 'A leap day is the last day.');
        self::assertSame('2026-12-31', new Semester('ws', 'WS 2026', '2026-10-01', '2027-01-01')->endsOn());
    }

    public function testTheNewestSemesterIsOpen(): void
    {
        $newest = new Semester('ss', 'SS 2027', '2027-04-01');

        self::assertNull($newest->endsOn());
        self::assertTrue($newest->includes('2027-04-01'));
        self::assertTrue($newest->includes('2099-12-31'));
        self::assertFalse($newest->includes('2027-03-31'));
    }

    public function testASemesterIncludesItsStartButNotTheNextStart(): void
    {
        $semester = new Semester('ws', 'WS 2026/27', '2026-10-01', '2027-04-01');

        self::assertFalse($semester->includes('2026-09-30'));
        self::assertTrue($semester->includes('2026-10-01'));
        self::assertTrue($semester->includes('2027-03-31'));
        self::assertFalse($semester->includes('2027-04-01'));
    }
}
