<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\Internal;

use Psr\Log\InvalidArgumentException;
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
     * @throws InvalidArgumentException for a level PSR-3 does not define
     */
    public static function validate(mixed $level): string
    {
        if (!is_string($level) || !isset(self::SEVERITY[$level])) {
            throw new InvalidArgumentException(sprintf('Unknown log level %s.', is_string($level) ? '"'.$level.'"' : get_debug_type($level)));
        }

        return $level;
    }

    public static function isDebug(string $level): bool
    {
        return LogLevel::DEBUG === $level;
    }
}
