<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\TextMatching;

use Kcms\Core\TextMatching\PublicApi\LikePatterns;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class LikePatternsTest extends TestCase
{
    public function testEscapesTheWildcardsAndTheEscapeCharacter(): void
    {
        self::assertSame('100\% a\_b c\\\d', LikePatterns::escape('100% a_b c\d'));
    }

    public function testAWordStartsTheTextOrAWordInsideIt(): void
    {
        self::assertSame(['mül%', '% mül%', '%-mül%', '%\_mül%'], LikePatterns::wordStart('mül'));
    }

    public function testWordStartEscapesTheWord(): void
    {
        self::assertSame(['5\%\_x%', '% 5\%\_x%', '%-5\%\_x%', '%\_5\%\_x%'], LikePatterns::wordStart('5%_x'));
    }

    public function testAWordWithSharpSAlsoGetsTheDoubleS(): void
    {
        self::assertSame(['Straße', 'Strasse'], LikePatterns::spellings('Straße'));
        self::assertSame(['STRAẞE', 'STRAssE'], LikePatterns::spellings('STRAẞE'));
        self::assertSame(
            ['straße%', '% straße%', '%-straße%', '%\_straße%', 'strasse%', '% strasse%', '%-strasse%', '%\_strasse%'],
            LikePatterns::wordStart('straße'),
        );
    }

    public function testAWordWithDoubleSAlsoGetsTheSharpS(): void
    {
        self::assertSame(['strasse', 'straße'], LikePatterns::spellings('strasse'));
        self::assertSame(['%Strasse%', '%Straße%'], LikePatterns::contains('Strasse'));
    }

    public function testAWordWithoutSharpSHasOneSpelling(): void
    {
        self::assertSame(['Müller'], LikePatterns::spellings('Müller'));
        self::assertSame(['%a\%b%'], LikePatterns::contains('a%b'));
    }

    public function testEndsWithEscapesTheSuffix(): void
    {
        self::assertSame('%.pdf', LikePatterns::endsWith('.pdf'));
        self::assertSame('%\_v2', LikePatterns::endsWith('_v2'));
    }
}
