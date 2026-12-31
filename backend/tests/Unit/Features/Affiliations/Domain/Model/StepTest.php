<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Affiliations\Domain\Model;

use Kcms\Features\Affiliations\Domain\Model\Affiliation;
use Kcms\Features\Affiliations\Domain\Model\ParseStepFailure;
use Kcms\Features\Affiliations\Domain\Model\Step;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class StepTest extends TestCase
{
    public function testTitleAndNoteAreTrimmed(): void
    {
        $step = self::step('2016W', "  Consenior\n", ' Im Jubiläumssemester ');

        self::assertSame(['2016W', 'Consenior', 'Im Jubiläumssemester'], [$step->semester->value, $step->title, $step->note]);
        self::assertNull(self::step('2016W', 'Consenior', "  \n")->note, 'A blank note is none.');
        self::assertNull(self::step('2016W', 'Consenior', null)->note);
    }

    public function testCharactersAreCountedNotBytes(): void
    {
        $step = self::step('2016W', str_repeat('ä', 100), str_repeat('ö', 500));

        self::assertSame(100, mb_strlen($step->title));
        self::assertSame(500, mb_strlen($step->note ?? ''));
    }

    #[DataProvider('invalid')]
    public function testInvalidStepsAreRefused(ParseStepFailure $failure, string $semester, string $title, ?string $note): void
    {
        self::assertSame($failure, Step::parse($semester, $title, $note));
    }

    /**
     * @return iterable<string, array{ParseStepFailure, string, string, ?string}>
     */
    public static function invalid(): iterable
    {
        yield 'no semester' => [ParseStepFailure::SemesterInvalid, 'WS 2014/15', 'Rezeption', null];

        yield 'a semester too early' => [ParseStepFailure::SemesterInvalid, '1944W', 'Rezeption', null];

        yield 'a blank title' => [ParseStepFailure::TitleMissing, '2014W', " \t", null];

        yield 'a long title' => [ParseStepFailure::TitleTooLong, '2014W', str_repeat('ä', 101), null];

        yield 'a long note' => [ParseStepFailure::NoteTooLong, '2014W', 'Rezeption', str_repeat('ä', 501)];
    }

    public function testAnAffiliationKeepsItsStepsBySemester(): void
    {
        $affiliation = new Affiliation('a-1', 'm-1', 'o-1', [
            self::step('2016S', 'Burschung', null),
            self::step('2016S', 'Bandverleihung', null),
            self::step('2014W', 'Rezeption', null),
            self::step('2014S', 'Beitritt', null),
            self::step('2016S', 'Consenior', null),
        ]);

        self::assertSame(
            ['Beitritt', 'Rezeption', 'Burschung', 'Bandverleihung', 'Consenior'],
            array_map(static fn (Step $step): string => $step->title, $affiliation->steps),
            'Those of the same semester stay in the order given.',
        );
    }

    private static function step(string $semester, string $title, ?string $note): Step
    {
        $step = Step::parse($semester, $title, $note);
        self::assertInstanceOf(Step::class, $step);

        return $step;
    }
}
