<?php

declare(strict_types=1);

namespace Kcms\Core\TextMatching\PublicApi;

/**
 * The names a filter value means (PRD 011, "Filter values match like
 * names"): those of the first level that finds any, from Exact through
 * AllWordStarts and AllContained to Guess, as WordMatch grades them.
 */
final class NameResolver
{
    private function __construct() {}

    /**
     * The candidates of the best level any of them reaches for the typed
     * value. A `*` skips Exact and stands for any letters, so `*` alone
     * means every candidate. Empty if not even a guess matches.
     *
     * @template T
     *
     * @param list<T>                   $candidates
     * @param callable(T): list<string> $spellingsOf
     *
     * @return list<T>
     */
    public static function resolve(string $typed, array $candidates, callable $spellingsOf, bool $phonetic = false): array
    {
        $isPattern = str_contains($typed, '*');
        $words = TextNormalizer::words(str_replace('*', ' ', $typed));
        if ([] === $words) {
            return $isPattern ? $candidates : [];
        }
        $best = 0;
        $found = [];
        foreach ($candidates as $candidate) {
            $level = 0;
            foreach ($spellingsOf($candidate) as $spelling) {
                $level = max($level, self::level($spelling, $words, $isPattern, $phonetic));
            }
            if ($level > $best) {
                $best = $level;
                $found = [];
            }
            if ($level > 0 && $level === $best) {
                $found[] = $candidate;
            }
        }

        return $found;
    }

    /**
     * @param list<string> $words
     */
    private static function level(string $spelling, array $words, bool $isPattern, bool $phonetic): int
    {
        $kind = WordMatch::of([$spelling], $words)->kind
            ?? (null === WordMatch::guess([$spelling], $words, $phonetic) ? null : MatchKind::Guess);
        if ($isPattern && MatchKind::Exact === $kind) {
            $kind = MatchKind::AllWordStarts;
        }

        return $kind->value ?? 0;
    }
}
