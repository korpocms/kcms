<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Core\TextMatching\PublicApi\Score;
use Kcms\Core\TextMatching\PublicApi\WordMatch;
use Kcms\Features\Semesters\Domain\Model\Semester;
use Kcms\Features\Semesters\Domain\Model\SemesterCriteria;
use Kcms\Features\Semesters\Domain\Model\SemesterSearchQuery;
use Kcms\Features\Semesters\Domain\Model\SemesterText;
use Kcms\Features\Semesters\Domain\Ports\CountSemestersFailure;
use Kcms\Features\Semesters\Domain\Ports\SearchSemestersFailure as StoreSearchSemestersFailure;
use Kcms\Features\Semesters\Domain\Ports\SemesterStore;

/**
 * Searches semesters by name and dates (PRD 011, ADR 044). SQL filters;
 * the scores and highlights come from WordMatch. Sorted by relevance,
 * only the newest RELEVANCE_ROWS matches are ranked. When no semester
 * matches and the query has no phrase, names close to the words are
 * offered as guesses.
 */
final readonly class SemesterSearch
{
    /** The most matches ranked by relevance (ADR 044). */
    public const int RELEVANCE_ROWS = 200;

    /** Fewer matches than this add guesses (ADR 044). */
    public const int GUESS_BELOW = 1;

    /** The largest page. */
    public const int MAX_LIMIT = 100;

    /** The most semesters the guess pass compares, newest first. */
    private const int GUESS_CANDIDATES = 1000;

    public function __construct(private SemesterStore $store) {}

    #[\NoDiscard]
    public function search(SemesterSearchQuery $query): FoundSemesters|SearchSemestersFailure
    {
        $offset = max(0, $query->offset);
        $limit = max(1, min(self::MAX_LIMIT, $query->limit));
        $texts = self::texts([...$query->words, ...$query->phrases]);
        $criteria = new SemesterCriteria(
            [...array_map(SemesterSpellings::included(...), self::texts($query->words)), ...array_map(static fn (string $phrase): SemesterText => new SemesterText([], [$phrase]), self::texts($query->phrases))],
            array_map(SemesterSpellings::excluded(...), self::texts($query->excluded)),
            $query->starts,
            $query->ends,
        );
        $total = $this->store->countSemesters($criteria);
        if ($total instanceof CountSemestersFailure) {
            return SearchSemestersFailure::DatabaseFailed;
        }
        $newestFirst = $query->byRelevance || $query->descending;

        if ([] === $texts) {
            $semesters = $this->store->searchSemesters($criteria, $newestFirst, $offset, $limit);

            return $semesters instanceof StoreSearchSemestersFailure ? SearchSemestersFailure::DatabaseFailed : new FoundSemesters(
                array_map(static fn (Semester $semester): FoundSemester => new FoundSemester($semester, null, []), $semesters),
                $total,
            );
        }

        if ($total < self::GUESS_BELOW && [] === $query->phrases) {
            $found = $this->withGuesses($criteria, $texts);
            if ($found instanceof SearchSemestersFailure) {
                return $found;
            }
            usort($found, $query->byRelevance
                ? static fn (FoundSemester $a, FoundSemester $b): int => self::scoreOf($a)->compare(self::scoreOf($b))
                : static fn (FoundSemester $a, FoundSemester $b): int => ($newestFirst ? -1 : 1) * strcmp($a->semester->startsOn, $b->semester->startsOn));

            return new FoundSemesters(array_slice($found, $offset, $limit), count($found));
        }

        if ($query->byRelevance) {
            $semesters = $this->store->searchSemesters($criteria, true, 0, self::RELEVANCE_ROWS);
            if ($semesters instanceof StoreSearchSemestersFailure) {
                return SearchSemestersFailure::DatabaseFailed;
            }
            $found = array_map(static fn (Semester $semester): FoundSemester => self::matched($semester, $texts), $semesters);
            usort($found, static fn (FoundSemester $a, FoundSemester $b): int => self::scoreOf($a)->compare(self::scoreOf($b)));

            return new FoundSemesters(array_slice($found, $offset, $limit), $total);
        }

        $semesters = $this->store->searchSemesters($criteria, $newestFirst, $offset, $limit);

        return $semesters instanceof StoreSearchSemestersFailure ? SearchSemestersFailure::DatabaseFailed : new FoundSemesters(
            array_map(static fn (Semester $semester): FoundSemester => self::matched($semester, $texts), $semesters),
            $total,
        );
    }

    /**
     * The few semesters that match, then the guesses among the others
     * that meet the remaining criteria.
     *
     * @param list<string> $words
     *
     * @return list<FoundSemester>|SearchSemestersFailure
     */
    #[\NoDiscard]
    private function withGuesses(SemesterCriteria $criteria, array $words): array|SearchSemestersFailure
    {
        $matches = $this->store->searchSemesters($criteria, true, 0, self::GUESS_BELOW);
        $candidates = $this->store->searchSemesters(new SemesterCriteria([], $criteria->excluded, $criteria->starts, $criteria->ends), true, 0, self::GUESS_CANDIDATES);
        if ($matches instanceof StoreSearchSemestersFailure || $candidates instanceof StoreSearchSemestersFailure) {
            return SearchSemestersFailure::DatabaseFailed;
        }
        $found = [];
        $matched = [];
        foreach ($matches as $semester) {
            $found[] = self::matched($semester, $words);
            $matched[$semester->id] = true;
        }
        foreach ($candidates as $semester) {
            if (isset($matched[$semester->id])) {
                continue;
            }
            $guess = WordMatch::guess([$semester->displayName], $words);
            if (null !== $guess) {
                $found[] = new FoundSemester($semester, $guess->score($semester->startsOn), $guess->highlights);
            }
        }

        return $found;
    }

    /**
     * The semester the SQL pass found, scored. Each text is scored in the
     * spelling the name uses (SemesterSpellings). The database compares
     * more loosely than WordMatch in rare cases, such as punctuation
     * inside a word; such a semester still counts, as contained.
     *
     * @param list<string> $texts
     */
    private static function matched(Semester $semester, array $texts): FoundSemester
    {
        $match = WordMatch::of([$semester->displayName], array_map(static fn (string $text): string => self::spellingIn($semester->displayName, $text), $texts));

        return null === $match
            ? new FoundSemester($semester, new Score(MatchKind::AllContained, 0, $semester->startsOn), [])
            : new FoundSemester($semester, $match->score($semester->startsOn), $match->highlights);
    }

    /**
     * The text, or the first of its other spellings that the name contains
     * when the text itself does not occur in it.
     */
    private static function spellingIn(string $name, string $text): string
    {
        foreach ([$text, ...SemesterSpellings::included($text)->spellings()] as $spelling) {
            if (null !== WordMatch::of([$name], [$spelling])) {
                return $spelling;
            }
        }

        return $text;
    }

    private static function scoreOf(FoundSemester $found): Score
    {
        return $found->score ?? new Score(MatchKind::Guess, PHP_INT_MAX);
    }

    /**
     * The texts without surrounding spaces, empty ones dropped.
     *
     * @param list<string> $texts
     *
     * @return list<string>
     */
    private static function texts(array $texts): array
    {
        return array_values(array_filter(array_map(trim(...), $texts), static fn (string $text): bool => '' !== $text));
    }
}
