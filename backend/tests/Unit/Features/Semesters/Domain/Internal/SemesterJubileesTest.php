<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Semesters\Domain\Internal;

use Kcms\Features\Semesters\Domain\Extensions\DirectoryMembership;
use Kcms\Features\Semesters\Domain\Internal\SemesterJubilees;
use Kcms\Features\Semesters\Domain\Model\Jubilee;
use Kcms\Features\Semesters\Domain\Model\Semester;
use PHPUnit\Framework\TestCase;

/**
 * Members reach every tenth semester in the current or the next semester.
 *
 * @internal
 *
 * @coversNothing
 */
final class SemesterJubileesTest extends TestCase
{
    private const string TODAY = '2026-12-27';

    public function testEveryTenthSemesterCountsFromTheSemesterOfJoining(): void
    {
        $jubilees = SemesterJubilees::of(self::semesters(), [
            new DirectoryMembership('m-a', 'Anton', '2022-04-01', null, null),
            new DirectoryMembership('m-b', 'Bert', '2022-12-01', null, null),
            new DirectoryMembership('m-c', 'Carl', '2017-04-15', null, null),
            new DirectoryMembership('m-h', 'Hans', '2027-04-01', null, null),
            new DirectoryMembership('m-n', 'Nils', null, null, null),
        ], self::TODAY);

        self::assertSame(['WS 2026/27', 'SS 2027'], array_map(static fn (array $entry): string => $entry[0]->displayName, $jubilees));
        // Carl joined in the SS 2017, six semesters before the records begin.
        self::assertSame([['m-c', 20], ['m-a', 10]], self::counts($jubilees[0][1]));
        // Bert joined in the middle of the WS 2022/23, which counts as his first.
        self::assertSame([['m-b', 10]], self::counts($jubilees[1][1]));
    }

    public function testMembersWhoLeftOrDiedAreLeftOut(): void
    {
        $jubilees = SemesterJubilees::of(self::semesters(), [
            new DirectoryMembership('m-l', 'Ludwig', '2022-04-01', '2026-06-30', null),
            new DirectoryMembership('m-d', 'Dieter', '2022-04-01', null, self::TODAY),
            new DirectoryMembership('m-f', 'Franz', '2022-04-01', '2027-06-01', null),
        ], self::TODAY);

        self::assertSame([['m-f', 10]], self::counts($jubilees[0][1]));
    }

    public function testTheNextSemesterOnlyIfRecorded(): void
    {
        $semesters = array_slice(self::semesters(), 1);

        self::assertCount(1, SemesterJubilees::of($semesters, [], self::TODAY));
        self::assertSame([], SemesterJubilees::of($semesters, [], '2020-03-31'), 'Before the first semester there is no current one.');
        self::assertSame([], SemesterJubilees::of([], [], self::TODAY));
    }

    /**
     * SS 2020 to SS 2027, newest first.
     *
     * @return list<Semester>
     */
    private static function semesters(): array
    {
        $semesters = [];
        for ($year = 2020; $year <= 2027; ++$year) {
            $semesters[] = new Semester("ss-{$year}", "SS {$year}", "{$year}-04-01");
            if ($year < 2027) {
                $semesters[] = new Semester("ws-{$year}", sprintf('WS %d/%02d', $year, ($year + 1) % 100), "{$year}-10-01");
            }
        }

        return array_reverse($semesters);
    }

    /**
     * @param list<Jubilee> $jubilees
     *
     * @return list<array{string, int}>
     */
    private static function counts(array $jubilees): array
    {
        return array_map(static fn (Jubilee $jubilee): array => [$jubilee->memberId, $jubilee->semesterCount], $jubilees);
    }
}
