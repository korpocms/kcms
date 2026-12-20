<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\PhpStan;

/**
 * Adapts a formatted rule message for use as a PHPStan tip.
 *
 * PHPStan's table output trims the bytes of " •" from the start of every
 * tip line. That cuts the first byte off symbols such as "✗" and "✓",
 * which share it with "•", and the output fails as invalid UTF-8. A
 * symbol that starts a line is therefore moved to the end of the line.
 */
final class PhpStanTip
{
    private function __construct() {}

    public static function fromMessage(string $message): string
    {
        return implode("\n", array_map(self::line(...), explode("\n", $message)));
    }

    private static function line(string $line): string
    {
        if (1 !== preg_match('/^([^\x00-\x7F]) (.+)$/u', $line, $match)) {
            return $line;
        }

        return $match[2].' '.$match[1];
    }
}
