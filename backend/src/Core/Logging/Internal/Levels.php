<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Psr\Log\LogLevel;

/**
 * The PSR-3 levels, from the most to the least severe.
 */
final class Levels
{
    private const array SEVERITY = [
        LogLevel::EMERGENCY => 0,
        LogLevel::ALERT => 1,
        LogLevel::CRITICAL => 2,
        LogLevel::ERROR => 3,
        LogLevel::WARNING => 4,
        LogLevel::NOTICE => 5,
        LogLevel::INFO => 6,
        LogLevel::DEBUG => 7,
    ];

    private function __construct() {}

    /**
     * The level, if PSR-3 defines it. KCMS deviates from PSR-3 here: an
     * unknown level is a bug of the caller, not an InvalidArgumentException
     * (ADR 037).
     */
    public static function validate(mixed $level): string
    {
        if (!is_string($level) || !isset(self::SEVERITY[$level])) {
            throw new Unrecoverable(sprintf('Log levels are PSR-3 levels, but %s is not.', is_string($level) ? '"'.$level.'"' : get_debug_type($level)));
        }

        return $level;
    }

    /**
     * The level and every more severe one, from the most severe; null if
     * PSR-3 does not define the level.
     *
     * @return null|list<string>
     */
    public static function atOrAbove(string $level): ?array
    {
        $severity = self::SEVERITY[$level] ?? null;
        if (null === $severity) {
            return null;
        }

        return array_keys(array_filter(self::SEVERITY, static fn (int $other): bool => $other <= $severity));
    }

    public static function isDebug(string $level): bool
    {
        return LogLevel::DEBUG === $level;
    }
}
