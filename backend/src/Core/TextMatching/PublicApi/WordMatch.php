<?php

declare(strict_types=1);

namespace Kcms\Core\TextMatching\PublicApi;

use Kcms\Core\TextMatching\Internal\FoldedText;

/**
 * How the query words match the fields of one record (ADR 044), with the
 * parts of each field to highlight.
 *
 * Fields are raw texts, such as a member's full name, first name, last
 * name, and nickname; the first field is the one shown as the result's
 * title. Query words are raw too; a phrase is passed as one word with
 * spaces and must then occur as a whole. Both are normalized here.
 *
 * Highlights are `[start, end]` ranges in the original field, `end`
 * exclusive, counted in UTF-16 code units as JavaScript indexes strings,
 * sorted and without overlap: `text.slice(start, end)` in the frontend
 * gives the highlighted part. `highlights` holds the first field's ranges,
 * `fieldHighlights` the ranges of every field in the order given.
 */
final readonly class WordMatch
{
    /** @var list<array{int, int}> the first field's ranges */
    public array $highlights;

    /**
     * @param int                         $distance        the summed edit distance of a guess; 0 otherwise
     * @param list<list<array{int, int}>> $fieldHighlights one list of ranges per field
     */
    private function __construct(
        public MatchKind $kind,
        public int $distance,
        public array $fieldHighlights,
    ) {
        $this->highlights = $fieldHighlights[0] ?? [];
    }

    /**
     * The match of the SQL pass: Exact if the first field equals the query
     * words joined by spaces; AllWordStarts if every word starts a word in
     * some field; AllContained if every word occurs inside some field;
     * null if a word occurs in no field or there are no words. Guesses are
     * left to guess().
     *
     * @param list<string> $fields
     * @param list<string> $words
     */
    public static function of(array $fields, array $words): ?self
    {
        $query = self::normalizedWords($words);
        if ([] === $query) {
            return null;
        }
        $folded = self::folded($fields);
        $title = $folded[0];
        if ($title->text === implode(' ', $query)) {
            $highlights = self::highlightsOf($folded, $query, false);
            $highlights[0] = [$title->originalRange(0, mb_strlen($title->text, 'UTF-8'))];

            return new self(MatchKind::Exact, 0, $highlights);
        }

        $texts = array_map(static fn (FoldedText $field): string => $field->text, $folded);
        $kind = MatchKind::AllWordStarts;
        foreach ($query as $word) {
            if (self::startsAWord($texts, $word)) {
                continue;
            }
            if (!self::occursIn($texts, $word)) {
                return null;
            }
            $kind = MatchKind::AllContained;
        }

        return new self($kind, 0, self::highlightsOf($folded, $query, MatchKind::AllContained === $kind));
    }

    /**
     * The match of the guess pass: every query word is within
     * EditDistance::allowed() of a word of some field, compared with the
     * whole field word and with its start of the same length, or, with
     * $phonetic, has the same Kölner Phonetik code as one. The distance is
     * the sum of each query word's smallest distance; a phonetic match
     * counts its edit distance. Null if a word matches nothing or there
     * are no words. Phrases are split into their words.
     *
     * @param list<string> $fields
     * @param list<string> $words
     */
    public static function guess(array $fields, array $words, bool $phonetic = false): ?self
    {
        $query = [];
        foreach ($words as $word) {
            array_push($query, ...TextNormalizer::words($word));
        }
        if ([] === $query) {
            return null;
        }

        $folded = self::folded($fields);
        $fieldWords = array_map(
            static fn (FoldedText $field): array => '' === $field->text ? [] : explode(' ', $field->text),
            $folded,
        );

        $total = 0;
        $ranges = array_fill(0, count($folded), []);
        foreach ($query as $word) {
            $best = self::closest($word, $fieldWords, $phonetic);
            if (null === $best) {
                return null;
            }
            [$distance, $field, $index] = $best;
            $total += $distance;
            $ranges[$field][] = $folded[$field]->originalRange(...$folded[$field]->wordRanges()[$index]);
        }

        return new self(MatchKind::Guess, $total, array_map(self::merged(...), $ranges));
    }

    /**
     * The score of this match for a record of the given recency.
     */
    public function score(?string $recency = null): Score
    {
        return new Score($this->kind, $this->distance, $recency);
    }

    /**
     * The fields folded; at least one, so a record without fields has an
     * empty title.
     *
     * @param list<string> $fields
     *
     * @return non-empty-list<FoldedText>
     */
    private static function folded(array $fields): array
    {
        return array_map(FoldedText::of(...), [] === $fields ? [''] : $fields);
    }

    /**
     * The ranges per field where a query word starts a word; with
     * $contained, a word that starts no word of a field is highlighted
     * where it occurs inside one.
     *
     * @param non-empty-list<FoldedText> $folded
     * @param list<string>               $query
     *
     * @return list<list<array{int, int}>>
     */
    private static function highlightsOf(array $folded, array $query, bool $contained): array
    {
        $highlights = [];
        foreach ($folded as $field) {
            $ranges = [];
            foreach ($query as $word) {
                $found = $field->occurrences($word, true);
                if ([] === $found && $contained) {
                    $found = $field->occurrences($word, false);
                }
                foreach ($found as [$start, $end]) {
                    $ranges[] = $field->originalRange($start, $end);
                }
            }
            $highlights[] = self::merged($ranges);
        }

        return $highlights;
    }

    /**
     * @param list<list<string>> $fieldWords
     *
     * @return ?array{int, int, int} distance, field, and word index of the closest field word
     */
    private static function closest(string $word, array $fieldWords, bool $phonetic): ?array
    {
        $allowed = EditDistance::allowed($word);
        $length = mb_strlen($word, 'UTF-8');
        $code = $phonetic ? self::distinctiveCode($word) : '';
        $best = null;
        foreach ($fieldWords as $field => $candidates) {
            foreach ($candidates as $index => $candidate) {
                $distance = self::distance($word, $length, $candidate);
                if ($distance > $allowed) {
                    if ('' === $code || KoelnerPhonetik::code($candidate) !== $code) {
                        continue;
                    }
                }
                if (null === $best || $distance < $best[0]) {
                    $best = [$distance, $field, $index];
                }
            }
        }

        return $best;
    }

    /**
     * The word's sound code, or '' when it has fewer than two consonant
     * sounds: short codes such as "06" for Jonny, Heini, and Anna say too
     * little to call two names alike.
     */
    private static function distinctiveCode(string $word): string
    {
        $code = KoelnerPhonetik::code($word);

        return strlen(str_replace('0', '', $code)) < 2 ? '' : $code;
    }

    private static function distance(string $word, int $length, string $candidate): int
    {
        $distance = EditDistance::between($word, $candidate);
        if (mb_strlen($candidate, 'UTF-8') > $length) {
            $distance = min($distance, EditDistance::between($word, mb_substr($candidate, 0, $length, 'UTF-8')));
        }

        return $distance;
    }

    /**
     * @param list<string> $words
     *
     * @return list<string>
     */
    private static function normalizedWords(array $words): array
    {
        return array_values(array_filter(
            array_map(TextNormalizer::normalize(...), $words),
            static fn (string $word): bool => '' !== $word,
        ));
    }

    /**
     * @param list<string> $texts
     */
    private static function startsAWord(array $texts, string $word): bool
    {
        foreach ($texts as $text) {
            if (str_contains(' '.$text, ' '.$word)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param list<string> $texts
     */
    private static function occursIn(array $texts, string $word): bool
    {
        foreach ($texts as $text) {
            if (str_contains($text, $word)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param list<array{int, int}> $ranges
     *
     * @return list<array{int, int}>
     */
    private static function merged(array $ranges): array
    {
        usort($ranges, static fn (array $a, array $b): int => $a[0] <=> $b[0] ?: $a[1] <=> $b[1]);
        $merged = [];
        foreach ($ranges as [$start, $end]) {
            $last = count($merged) - 1;
            if ($last >= 0 && $start <= $merged[$last][1]) {
                $merged[$last][1] = max($merged[$last][1], $end);

                continue;
            }
            $merged[] = [$start, $end];
        }

        return $merged;
    }
}
