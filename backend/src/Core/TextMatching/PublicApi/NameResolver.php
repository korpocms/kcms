<?php

declare(strict_types=1);

namespace Kcms\Core\TextMatching\PublicApi;

/**
 * The names a filter value means (PRD 011, "Filter values match like
 * names"): the exact name, else every name whose words the value's words
 * start. A value with `*` is a wildcard over the whole name instead.
 * Names are never guessed; only free words are.
 */
final class NameResolver
{
    private function __construct() {}

    /**
     * The candidates the typed value means, compared as TextNormalizer
     * folds text. `*` alone means every candidate. Empty if none matches.
     *
     * @template T
     *
     * @param list<T>                   $candidates
     * @param callable(T): list<string> $spellingsOf
     *
     * @return list<T>
     */
    public static function resolve(string $typed, array $candidates, callable $spellingsOf): array
    {
        $levels = str_contains($typed, '*') ? [self::wildcard($typed)] : [self::exact($typed), self::prefix($typed)];
        foreach ($levels as $level) {
            $found = array_values(array_filter(
                $candidates,
                static fn (mixed $candidate): bool => [] !== array_filter($spellingsOf($candidate), static fn (string $spelling): bool => $level(TextNormalizer::normalize($spelling))),
            ));
            if ([] !== $found) {
                return $found;
            }
        }

        return [];
    }

    /**
     * @return \Closure(string): bool
     */
    private static function exact(string $typed): \Closure
    {
        $wanted = TextNormalizer::normalize($typed);

        return static fn (string $name): bool => '' !== $wanted && $name === $wanted;
    }

    /**
     * @return \Closure(string): bool
     */
    private static function prefix(string $typed): \Closure
    {
        $words = TextNormalizer::words($typed);

        return static fn (string $name): bool => [] !== $words && [] === array_filter(
            $words,
            static fn (string $word): bool => [] === array_filter(explode(' ', $name), static fn (string $part): bool => str_starts_with($part, $word)),
        );
    }

    /**
     * @return \Closure(string): bool
     */
    private static function wildcard(string $typed): \Closure
    {
        $parts = array_map(TextNormalizer::normalize(...), explode('*', $typed));
        $pattern = '/^'.implode('.*', array_map(static fn (string $part): string => preg_quote($part, '/'), $parts)).'$/u';

        return static fn (string $name): bool => 1 === preg_match($pattern, $name);
    }
}
