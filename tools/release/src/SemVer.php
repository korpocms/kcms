<?php

declare(strict_types=1);

namespace Kcms\Tools\Release;

/**
 * Validates and orders version strings by SemVer 2.0 precedence.
 */
final class SemVer
{
    private const string PATTERN = '/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)'
        .'(?:-((?:0|[1-9][0-9]*|[0-9]*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9][0-9]*|[0-9]*[a-zA-Z-][0-9a-zA-Z-]*))*))?'
        .'(?:\+[0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*)?$/D';

    private function __construct() {}

    public static function isValid(string $version): bool
    {
        return 1 === preg_match(self::PATTERN, $version);
    }

    /**
     * Compares two versions by precedence: negative, zero, or positive like
     * the spaceship operator. Build metadata does not affect precedence.
     */
    public static function compare(string $a, string $b): int
    {
        [$coreA, $preA] = self::parse($a);
        [$coreB, $preB] = self::parse($b);

        foreach ([0, 1, 2] as $i) {
            $result = self::compareNumbers($coreA[$i], $coreB[$i]);
            if (0 !== $result) {
                return $result;
            }
        }

        // A version without prerelease ranks above any prerelease of it.
        if ([] === $preA || [] === $preB) {
            return ([] === $preA) <=> ([] === $preB);
        }

        foreach ($preA as $i => $identifierA) {
            if (!isset($preB[$i])) {
                return 1;
            }
            $result = self::compareIdentifiers($identifierA, $preB[$i]);
            if (0 !== $result) {
                return $result;
            }
        }

        return count($preA) <=> count($preB);
    }

    /**
     * @return array{list<string>, list<string>}
     */
    private static function parse(string $version): array
    {
        if (1 !== preg_match(self::PATTERN, $version, $matches)) {
            throw new \InvalidArgumentException(sprintf('"%s" is not a SemVer 2.0 version.', $version));
        }

        $prerelease = $matches[4] ?? '';

        return [
            [$matches[1], $matches[2], $matches[3]],
            '' === $prerelease ? [] : explode('.', $prerelease),
        ];
    }

    private static function compareIdentifiers(string $a, string $b): int
    {
        $numericA = 1 === preg_match('/^[0-9]+$/D', $a);
        $numericB = 1 === preg_match('/^[0-9]+$/D', $b);

        if ($numericA && $numericB) {
            return self::compareNumbers($a, $b);
        }

        // Numeric identifiers rank below alphanumeric ones.
        if ($numericA || $numericB) {
            return $numericA ? -1 : 1;
        }

        return strcmp($a, $b) <=> 0;
    }

    /**
     * Compares digit strings without leading zeros, so values beyond the
     * integer range still order correctly.
     */
    private static function compareNumbers(string $a, string $b): int
    {
        if (strlen($a) !== strlen($b)) {
            return strlen($a) <=> strlen($b);
        }

        return strcmp($a, $b) <=> 0;
    }
}
