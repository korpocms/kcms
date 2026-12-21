<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Applies the content rules of ADR 035 to the values of an entry:
 *
 * - Values under keys that name secrets (passwords, tokens, session IDs,
 *   cookies, credentials, keys, setup codes) are replaced by "[redacted]".
 * - Exceptions become class, message, code, file, line, and a stack trace
 *   without call arguments, which could hold personal data or secrets.
 * - Failures (ADR 036) become their type with their case, for an enum, or
 *   their public fields, for a class. Enums in the fields become their
 *   case names; failures never nest, so there is no cause chain.
 * - Objects other than exceptions, dates, and enums are reduced to their
 *   class name, so no string conversion leaks their contents.
 * - Long strings are shortened and deep structures cut off, so one entry
 *   cannot flood the log.
 *
 * Personal data that a caller puts under an innocent key is not detected;
 * code review checks log calls for it.
 */
final class ContextNormalizer
{
    public const string REDACTED = '[redacted]';

    private const string SENSITIVE_KEY = '/pass(word|wd|phrase)?|secret|token|session|cookie|authori[sz]ation|credential|api.?key|private.?key|csrf|setup.?code|signature/i';

    private const int MAX_DEPTH = 6;

    private const int MAX_STRING_LENGTH = 2000;

    private const int MAX_TRACE_FRAMES = 30;

    private function __construct() {}

    /**
     * @param array<mixed> $values
     *
     * @return array<string, mixed>
     */
    public static function normalize(array $values): array
    {
        $normalized = [];
        foreach ($values as $key => $value) {
            $normalized[(string) $key] = self::value($value, (string) $key, 1);
        }

        return $normalized;
    }

    private static function value(mixed $value, string $key, int $depth): mixed
    {
        if (1 === preg_match(self::SENSITIVE_KEY, $key) && null !== $value) {
            return self::REDACTED;
        }

        return match (true) {
            null === $value, is_bool($value), is_int($value) => $value,
            is_float($value) => is_finite($value) ? $value : (string) $value,
            is_string($value) => self::string($value),
            $value instanceof \Throwable => self::throwable($value, $depth),
            $value instanceof Failure => self::failure($value, $depth),
            $value instanceof \DateTimeInterface => $value->format(\DateTimeInterface::ATOM),
            $value instanceof \BackedEnum => $value->value,
            $value instanceof \UnitEnum => $value->name,
            is_array($value) => self::array($value, $depth),
            is_object($value) => ['object' => $value::class],
            default => '['.get_debug_type($value).']',
        };
    }

    /**
     * @param array<mixed> $values
     *
     * @return array<mixed>|string
     */
    private static function array(array $values, int $depth): array|string
    {
        if ($depth >= self::MAX_DEPTH) {
            return '[too deep]';
        }
        $normalized = [];
        foreach ($values as $key => $value) {
            $normalized[$key] = self::value($value, (string) $key, $depth + 1);
        }

        return $normalized;
    }

    /**
     * @return array<string, mixed>|string
     */
    private static function failure(Failure $failure, int $depth): array|string
    {
        if ($failure instanceof \UnitEnum) {
            return ['type' => $failure::class, 'case' => $failure->name];
        }
        if ($depth >= self::MAX_DEPTH) {
            return '[too deep]';
        }
        $fields = [];
        foreach (get_object_vars($failure) as $name => $value) {
            $fields[$name] = self::field($value, $name, $depth + 1);
        }

        return ['type' => $failure::class, 'fields' => $fields];
    }

    /**
     * A field of a failure: like any other value, except that enums are
     * shown by their case name, also inside arrays.
     */
    private static function field(mixed $value, string $key, int $depth): mixed
    {
        if (1 === preg_match(self::SENSITIVE_KEY, $key)) {
            return self::value($value, $key, $depth);
        }
        if ($value instanceof \UnitEnum && !$value instanceof Failure) {
            return $value->name;
        }
        if (is_array($value)) {
            if ($depth >= self::MAX_DEPTH) {
                return '[too deep]';
            }
            $normalized = [];
            foreach ($value as $index => $element) {
                $normalized[$index] = self::field($element, (string) $index, $depth + 1);
            }

            return $normalized;
        }

        return self::value($value, $key, $depth);
    }

    private static function string(string $value): string
    {
        if (!mb_check_encoding($value, 'UTF-8')) {
            return '[binary, '.strlen($value).' bytes]';
        }

        return mb_strlen($value) > self::MAX_STRING_LENGTH ? mb_substr($value, 0, self::MAX_STRING_LENGTH).'…' : $value;
    }

    /**
     * @return array<string, mixed>|string
     */
    private static function throwable(\Throwable $error, int $depth): array|string
    {
        if ($depth >= self::MAX_DEPTH) {
            return '[too deep]';
        }
        $normalized = [
            'class' => $error::class,
            'message' => self::string($error->getMessage()),
            'code' => $error->getCode(),
            'file' => $error->getFile(),
            'line' => $error->getLine(),
            'trace' => self::trace($error),
        ];
        $previous = $error->getPrevious();
        if (null !== $previous) {
            $normalized['previous'] = self::throwable($previous, $depth + 1);
        }

        return $normalized;
    }

    /**
     * @return list<string>
     */
    private static function trace(\Throwable $error): array
    {
        $frames = [];
        foreach (array_slice($error->getTrace(), 0, self::MAX_TRACE_FRAMES) as $frame) {
            $location = isset($frame['file']) ? sprintf('%s:%d', $frame['file'], $frame['line'] ?? 0) : '[internal]';
            $frames[] = sprintf('%s %s%s%s()', $location, $frame['class'] ?? '', $frame['type'] ?? '', $frame['function']);
        }

        return $frames;
    }
}
