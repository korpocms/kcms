<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Semesters\Domain\Internal;

use Kcms\Features\Semesters\Domain\Internal\SemesterSpellings;
use PHPUnit\Framework\TestCase;

/**
 * The common ways to write a semester find each other.
 *
 * @internal
 *
 * @coversNothing
 */
final class SemesterSpellingsTest extends TestCase
{
    public function testTypesHaveTheirOtherSpellingsAtWordStarts(): void
    {
        self::assertSame(['ws', 'winter', 'wintersemester'], SemesterSpellings::included('WiSe')->wordStarts);
        self::assertSame(['ss', 'sose', 'sommer'], SemesterSpellings::included('Sommersemester')->wordStarts);
        self::assertSame([], SemesterSpellings::included('Jubiläum')->wordStarts);
    }

    public function testYearPairsHaveEveryWriting(): void
    {
        self::assertSame(['17/18', '2017/2018'], SemesterSpellings::included('17/18')->contains);
        self::assertSame(['2017/18', '17/18', '2017/2018'], SemesterSpellings::included('2017/18')->contains);
        self::assertSame(['99/00', '1999/2000'], SemesterSpellings::included('99/00')->contains);
        self::assertSame(['12/24'], SemesterSpellings::included('12/24')->contains, 'Not a year pair.');
    }

    public function testAYearAlsoFindsThePairEndingInIt(): void
    {
        self::assertSame(['2018', '/18'], SemesterSpellings::included('2018')->contains);
        self::assertSame(['18'], SemesterSpellings::included('18')->contains);
    }

    public function testAnExcludedWordStartsAWordAsTyped(): void
    {
        $excluded = SemesterSpellings::excluded('2017/2018');
        self::assertSame(['2017/2018'], $excluded->wordStarts);
        self::assertSame(['17/18'], $excluded->contains);
    }

    public function testFilterValuesAndNamesMeetInOneWriting(): void
    {
        self::assertSame('ws 17/18', SemesterSpellings::canonical('WiSe 17/18'));
        self::assertSame('ss 2017/2018', SemesterSpellings::canonical('Sommersemester 2017/18'));
        self::assertSame(['Wintersemester 2017/18', 'ws 2017/2018', 'ws 17/18'], SemesterSpellings::writings('Wintersemester 2017/18'));
        self::assertSame(['Jubiläum 2017'], SemesterSpellings::writings('Jubiläum 2017'));
    }

    public function testAWordIsScoredInTheNamesSpelling(): void
    {
        self::assertSame('ws', SemesterSpellings::inName('WS 2017/18', 'Winter'));
        self::assertSame('/18', SemesterSpellings::inName('WS 2017/18', '2018'));
        self::assertSame('Senior', SemesterSpellings::inName('WS 2017/18', 'Senior'));
    }
}
