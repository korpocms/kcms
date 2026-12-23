<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\TextMatching;

use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Core\TextMatching\PublicApi\WordMatch;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class WordMatchTest extends TestCase
{
    public function testTheWholeFirstFieldEqualsTheQuery(): void
    {
        $match = WordMatch::of(['Max Müller', 'Max', 'Müller'], ['max', 'MUELLER']);
        self::assertNull($match, 'ue is not folded to u, so "mueller" does not occur.');

        $match = WordMatch::of(['Max Müller', 'Max', 'Müller'], ['max', 'muller']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::Exact, $match->kind);
        self::assertSame(0, $match->distance);
        self::assertSame([[0, 10]], $match->highlights);
    }

    public function testExactIgnoresPunctuationBetweenWords(): void
    {
        $match = WordMatch::of(['Müller-Lüdenscheidt'], ['Müller', 'Lüdenscheidt']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::Exact, $match->kind);
        self::assertSame([[0, 19]], $match->highlights);
    }

    public function testEveryWordStartsAWord(): void
    {
        $match = WordMatch::of(['Max Müller-Lüdenscheidt', 'Rex'], ['lüd', 'MAX']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::AllWordStarts, $match->kind);
        self::assertSame([[0, 3], [11, 14]], $match->highlights);
    }

    public function testAWordMayStartAWordInAnotherField(): void
    {
        $match = WordMatch::of(['Max Müller', 'Rex'], ['max', 're']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::AllWordStarts, $match->kind);
        self::assertSame([[0, 3]], $match->highlights);
    }

    public function testAWordInsideAWordMakesItAllContained(): void
    {
        $match = WordMatch::of(['Getränkerechnung 2024.pdf'], ['rechnung', '2024']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::AllContained, $match->kind);
        self::assertSame([[8, 16], [17, 21]], $match->highlights);
    }

    public function testOverlappingHighlightsMerge(): void
    {
        $match = WordMatch::of(['Anna Berg'], ['ann', 'anna']);
        self::assertNotNull($match);
        self::assertSame([[0, 4]], $match->highlights);
    }

    public function testHighlightsEveryWordStartOccurrence(): void
    {
        $match = WordMatch::of(['Anna Annabell Hannah'], ['ann']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::AllWordStarts, $match->kind);
        self::assertSame([[0, 3], [5, 8]], $match->highlights);
    }

    public function testSharpSMatchesDoubleSAndHighlightsTheOriginalLetter(): void
    {
        $match = WordMatch::of(['Hauptstraße 5'], ['strasse']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::AllContained, $match->kind);
        self::assertSame([[5, 11]], $match->highlights);

        $match = WordMatch::of(['Strasse'], ['Straß']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::AllWordStarts, $match->kind);
        self::assertSame([[0, 6]], $match->highlights);
    }

    public function testHighlightsCountUtf16CodeUnits(): void
    {
        $match = WordMatch::of(["\u{1F600} Fest Müller"], ['müll']);
        self::assertNotNull($match);
        self::assertSame([[8, 12]], $match->highlights, 'The emoji takes two code units.');

        $match = WordMatch::of(["Mu\u{0308}ller"], ['mul']);
        self::assertNotNull($match);
        self::assertSame([[0, 4]], $match->highlights, 'A combining mark stays with its letter.');
    }

    public function testAPhraseMustOccurAsAWhole(): void
    {
        $match = WordMatch::of(['Protokoll der Sitzung'], ['der sitz']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::AllWordStarts, $match->kind);
        self::assertSame([[10, 18]], $match->highlights);

        self::assertNull(WordMatch::of(['Protokoll der Sitzung'], ['sitzung der']));
    }

    public function testAWordThatOccursNowhereFails(): void
    {
        self::assertNull(WordMatch::of(['Max Müller', 'Rex'], ['max', 'schmidt']));
    }

    public function testNoWordsMatchNothing(): void
    {
        self::assertNull(WordMatch::of(['Max'], []));
        self::assertNull(WordMatch::of(['Max'], ['-', ' ']));
        self::assertNull(WordMatch::of([], ['max']));
    }

    public function testEscapingCharactersAreMatchedLiterally(): void
    {
        $match = WordMatch::of(['50%_Rabatt'], ['rabatt']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::AllWordStarts, $match->kind);
        self::assertSame([[4, 10]], $match->highlights);
    }

    public function testGuessesWithinTheAllowedDistance(): void
    {
        $match = WordMatch::guess(['Max Müller'], ['Müler']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::Guess, $match->kind);
        self::assertSame(1, $match->distance);
        self::assertSame([[4, 10]], $match->highlights);
    }

    public function testGuessesTheStartOfALongerWord(): void
    {
        $match = WordMatch::guess(['Lüdenscheidt'], ['lüdemsch']);
        self::assertNotNull($match);
        self::assertSame(1, $match->distance);
    }

    public function testShortWordsAreNotGuessed(): void
    {
        self::assertNull(WordMatch::guess(['Mayr'], ['Mair']));
    }

    public function testGuessesSumTheDistances(): void
    {
        $match = WordMatch::guess(['Protokoll Sitzung', 'Vorstand'], ['prodokoll', 'vorstnd']);
        self::assertNotNull($match);
        self::assertSame(2, $match->distance);
        self::assertSame([[0, 9]], $match->highlights, 'highlights holds only the first field.');
        self::assertSame([[[0, 9]], [[0, 8]]], $match->fieldHighlights);
    }

    public function testAGuessNeedsEveryWord(): void
    {
        self::assertNull(WordMatch::guess(['Protokoll Sitzung'], ['protokol', 'kasse']));
        self::assertNull(WordMatch::guess(['Protokoll'], []));
    }

    public function testPhoneticGuessesMatchNamesThatSoundAlike(): void
    {
        self::assertNull(WordMatch::guess(['Hans Meier'], ['Mayr']));

        $match = WordMatch::guess(['Hans Meier'], ['Mayr'], phonetic: true);
        self::assertNotNull($match);
        self::assertSame(MatchKind::Guess, $match->kind);
        self::assertSame(3, $match->distance, 'A phonetic match counts its edit distance.');
        self::assertSame([[5, 10]], $match->highlights);
    }

    public function testThePhoneticGuessPrefersTheSmallestDistance(): void
    {
        $match = WordMatch::guess(['Meyer', 'Maier'], ['Mayer'], phonetic: true);
        self::assertNotNull($match);
        self::assertSame(1, $match->distance);
    }

    public function testASoundCodeWithOneConsonantGuessesNothing(): void
    {
        self::assertNull(WordMatch::guess(['Heiner Niehaus', 'Heini'], ['jonny'], phonetic: true));
        self::assertNull(WordMatch::guess(['Anna Vogt'], ['jonny'], phonetic: true));
    }

    public function testAMatchGivesItsScore(): void
    {
        $match = WordMatch::guess(['Max Müller'], ['Müler']);
        self::assertNotNull($match);
        $score = $match->score('2024-10-01');
        self::assertSame(MatchKind::Guess, $score->kind);
        self::assertSame(1, $score->distance);
        self::assertSame('2024-10-01', $score->recency);
    }

    public function testHighlightsEveryField(): void
    {
        $match = WordMatch::of(['Max Müller', 'Rex'], ['max', 're']);
        self::assertNotNull($match);
        self::assertSame([[[0, 3]], [[0, 2]]], $match->fieldHighlights);
        self::assertSame($match->fieldHighlights[0], $match->highlights);
    }

    public function testAFieldWithoutAMatchHasNoHighlights(): void
    {
        $match = WordMatch::of(['Max Müller', ''], ['müll']);
        self::assertNotNull($match);
        self::assertSame([[[4, 8]], []], $match->fieldHighlights);
    }

    public function testAnExactMatchAlsoHighlightsTheOtherFields(): void
    {
        $match = WordMatch::of(['Max Müller', 'Max'], ['max', 'muller']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::Exact, $match->kind);
        self::assertSame([[[0, 10]], [[0, 3]]], $match->fieldHighlights);
    }

    public function testFieldHighlightsFoldAccentsInTheOriginal(): void
    {
        $match = WordMatch::of(['Hans Meier', 'Tröte-Fuß'], ['trote', 'fuss']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::AllWordStarts, $match->kind);
        self::assertSame([[], [[0, 5], [6, 9]]], $match->fieldHighlights);

        $match = WordMatch::of(['Hans Meier', 'Kampfhähnchen'], ['hahn']);
        self::assertNotNull($match);
        self::assertSame(MatchKind::AllContained, $match->kind);
        self::assertSame([[], [[5, 9]]], $match->fieldHighlights);
    }

    public function testGuessesHighlightTheFieldTheyMatch(): void
    {
        $match = WordMatch::guess(['Hans Meier', 'Tröte'], ['Trotte'], phonetic: true);
        self::assertNotNull($match);
        self::assertSame([[], [[0, 5]]], $match->fieldHighlights);
        self::assertSame([], $match->highlights);

        $match = WordMatch::guess(['Hans Meier', 'Schmalhans'], ['Mayr'], phonetic: true);
        self::assertNotNull($match);
        self::assertSame([[[5, 10]], []], $match->fieldHighlights);
    }
}
