<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Affiliations\Domain\Model;

use Kcms\Features\Affiliations\Domain\Model\ParseSemesterFailure;
use Kcms\Features\Affiliations\Domain\Model\Semester;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class SemesterTest extends TestCase
{
    #[DataProvider('semesters')]
    public function testOnlySemestersOfTheCalendarAreParsed(string $input, ?ParseSemesterFailure $failure): void
    {
        $semester = Semester::parse($input);

        if (null === $failure) {
            self::assertInstanceOf(Semester::class, $semester);
            self::assertSame($input, $semester->value);
        } else {
            self::assertSame($failure, $semester);
        }
    }

    /**
     * @return iterable<string, array{string, ?ParseSemesterFailure}>
     */
    public static function semesters(): iterable
    {
        yield 'summer' => ['2014S', null];

        yield 'winter' => ['2014W', null];

        yield 'the first' => ['1945S', null];

        yield 'before the first' => ['1944W', ParseSemesterFailure::OutOfRange];

        yield 'the last' => ['2100W', null];

        yield 'after the last' => ['2101S', ParseSemesterFailure::OutOfRange];

        yield 'empty' => ['', ParseSemesterFailure::Malformed];

        yield 'only a year' => ['2014', ParseSemesterFailure::Malformed];

        yield 'another letter' => ['2014X', ParseSemesterFailure::Malformed];

        yield 'lower case' => ['2014w', ParseSemesterFailure::Malformed];

        yield 'a short year' => ['14W', ParseSemesterFailure::Malformed];

        yield 'a label' => ['WS 2014/15', ParseSemesterFailure::Malformed];

        yield 'a line break after it' => ["2014W\n", ParseSemesterFailure::Malformed];
    }

    public function testTheWinterFollowsTheSummerOfItsYear(): void
    {
        [$summer, $winter, $next] = array_map(self::semester(...), ['2014S', '2014W', '2015S']);

        self::assertTrue($winter->isAfter($summer));
        self::assertTrue($next->isAfter($winter));
        self::assertFalse($summer->isAfter($winter));
        self::assertFalse($summer->isAfter($summer));
    }

    private static function semester(string $value): Semester
    {
        $semester = Semester::parse($value);
        self::assertInstanceOf(Semester::class, $semester);

        return $semester;
    }
}
