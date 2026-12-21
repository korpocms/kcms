<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * A SemVer 2.0 version ordered by precedence. Build metadata is kept out of
 * the comparison, as SemVer requires.
 *
 * The release tooling has its own copy of these rules: application code
 * never uses tools/ (ARCH-14).
 */
final readonly class SemanticVersion
{
    private const string PATTERN = '/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)'
        .'(?:-((?:0|[1-9][0-9]*|[0-9]*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9][0-9]*|[0-9]*[a-zA-Z-][0-9a-zA-Z-]*))*))?'
        .'(?:\+[0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*)?$/D';

    /**
     * @param array{string, string, string} $core       major, minor, and patch as digit strings
     * @param list<string>                  $prerelease identifiers, empty for a release
     */
    private function __construct(
        private array $core,
        private array $prerelease,
    ) {}

    public static function isValid(string $version): bool
    {
        return 1 === preg_match(self::PATTERN, $version);
    }

    #[\NoDiscard]
    public static function parse(string $version): ParseSemanticVersionFailure|self
    {
        if (1 !== preg_match(self::PATTERN, $version, $matches)) {
            return ParseSemanticVersionFailure::Malformed;
        }

        $prerelease = $matches[4] ?? '';

        return new self([$matches[1], $matches[2], $matches[3]], '' === $prerelease ? [] : explode('.', $prerelease));
    }

    /**
     * A version that was checked before, such as the version of an index
     * entry, which the index parser accepts only as SemVer 2.0.
     */
    public static function ofChecked(string $version): self
    {
        $parsed = self::parse($version);
        if ($parsed instanceof ParseSemanticVersionFailure) {
            throw new Unrecoverable(sprintf('the checked version "%s" is SemVer 2.0', $version));
        }

        return $parsed;
    }

    public function isPrerelease(): bool
    {
        return [] !== $this->prerelease;
    }

    /**
     * Negative, zero, or positive like the spaceship operator.
     */
    public function compareTo(self $other): int
    {
        foreach ([0, 1, 2] as $i) {
            $result = self::compareNumbers($this->core[$i], $other->core[$i]);
            if (0 !== $result) {
                return $result;
            }
        }

        // A release ranks above any prerelease of the same version.
        if (!$this->isPrerelease() || !$other->isPrerelease()) {
            return $other->isPrerelease() <=> $this->isPrerelease();
        }

        foreach ($this->prerelease as $i => $identifier) {
            if (!isset($other->prerelease[$i])) {
                return 1;
            }
            $result = self::compareIdentifiers($identifier, $other->prerelease[$i]);
            if (0 !== $result) {
                return $result;
            }
        }

        return count($this->prerelease) <=> count($other->prerelease);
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
