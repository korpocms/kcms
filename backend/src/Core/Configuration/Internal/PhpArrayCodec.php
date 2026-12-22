<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * Encodes configuration as a PHP file that returns an array (ADR 019) and
 * decodes such files without executing them.
 *
 * Requested over HTTP, the file runs and outputs nothing, so a failed deny
 * rule exposes no secrets. The application itself never includes the
 * file: it parses the literal instead (ARCH-10 allows include only for
 * plugin discovery), so a tampered file cannot run code. The parser
 * accepts what var_export() writes plus the short array syntax, double
 * quoted strings without interpolation, and comments, so a file edited by
 * hand stays readable.
 */
final class PhpArrayCodec
{
    private const string HEADER = "<?php\n\n// Written by KCMS. Requested over HTTP, this file outputs nothing.\n\nreturn ";

    private string $source = '';

    private int $position = 0;

    /**
     * @param array<mixed> $values scalars, null, and arrays of them
     */
    public static function encode(array $values): string
    {
        self::assertEncodable($values, 'the configuration');

        return self::HEADER.var_export($values, true).";\n";
    }

    /**
     * The array the source returns, or why the source is not a PHP file
     * returning an array literal.
     *
     * @return array<mixed>|DecodeConfigurationFailure
     */
    #[\NoDiscard]
    public static function decode(string $source): array|DecodeConfigurationFailure
    {
        $parser = new self();
        $parser->source = $source;

        return $parser->parseFile();
    }

    private static function assertEncodable(mixed $value, string $where): void
    {
        if (is_array($value)) {
            foreach ($value as $key => $item) {
                self::assertEncodable($item, sprintf('%s[%s]', $where, var_export($key, true)));
            }

            return;
        }
        if (is_float($value) && !is_finite($value)) {
            throw new Unrecoverable(sprintf('Configuration values are finite numbers, but %s is not.', $where));
        }
        if (null !== $value && !is_scalar($value)) {
            throw new Unrecoverable(sprintf('Configuration values are scalars, null, or arrays of them, but %s is of type %s.', $where, get_debug_type($value)));
        }
    }

    /**
     * @return array<mixed>|DecodeConfigurationFailure
     */
    #[\NoDiscard]
    private function parseFile(): array|DecodeConfigurationFailure
    {
        $failure = $this->expect('<?php')
            ?? ($this->accept('declare') ? $this->expect('(', 'strict_types', '=', '1', ')', ';') : null)
            ?? $this->expect('return');
        if (null !== $failure) {
            return $failure;
        }
        $value = $this->parseArray();
        if ($value instanceof DecodeConfigurationFailure) {
            return $value;
        }
        $failure = $this->expect(';');
        if (null !== $failure) {
            return $failure;
        }
        $this->skipSpace();
        if ($this->position !== strlen($this->source)) {
            return $this->failure(SyntaxError::CodeAfterArray);
        }

        return $value;
    }

    /**
     * The value wrapped in a one-element array, because the value itself
     * may be null.
     *
     * @return array{mixed}|DecodeConfigurationFailure
     */
    #[\NoDiscard]
    private function parseValue(): array|DecodeConfigurationFailure
    {
        $this->skipSpace();
        $char = $this->source[$this->position] ?? '';
        if ('[' === $char || 0 === substr_compare($this->source, 'array', $this->position, 5, true)) {
            $value = $this->parseArray();
        } elseif ("'" === $char) {
            $value = $this->parseSingleQuoted();
        } elseif ('"' === $char) {
            $value = $this->parseDoubleQuoted();
        } else {
            return $this->parseScalar();
        }

        return $value instanceof DecodeConfigurationFailure ? $value : [$value];
    }

    /**
     * @return array<mixed>|DecodeConfigurationFailure
     */
    #[\NoDiscard]
    private function parseArray(): array|DecodeConfigurationFailure
    {
        $this->skipSpace();
        if ($this->accept('[')) {
            $close = ']';
        } else {
            $failure = $this->expect('array', '(');
            if (null !== $failure) {
                return $failure;
            }
            $close = ')';
        }

        $values = [];
        while (!$this->accept($close)) {
            $first = $this->parseValue();
            if ($first instanceof DecodeConfigurationFailure) {
                return $first;
            }
            if ($this->accept('=>')) {
                $key = $first[0];
                if (!is_int($key) && !is_string($key)) {
                    return $this->failure(SyntaxError::InvalidKey);
                }
                $value = $this->parseValue();
                if ($value instanceof DecodeConfigurationFailure) {
                    return $value;
                }
                $values[$key] = $value[0];
            } else {
                $values[] = $first[0];
            }
            if (!$this->accept(',')) {
                $failure = $this->expect($close);
                if (null !== $failure) {
                    return $failure;
                }

                break;
            }
        }

        return $values;
    }

    #[\NoDiscard]
    private function parseSingleQuoted(): DecodeConfigurationFailure|string
    {
        ++$this->position;
        $value = '';
        $length = strlen($this->source);
        while ($this->position < $length) {
            $char = $this->source[$this->position++];
            if ("'" === $char) {
                return $value;
            }
            if ('\\' === $char && in_array($this->source[$this->position] ?? '', ['\\', "'"], true)) {
                $char = $this->source[$this->position++];
            }
            $value .= $char;
        }

        return $this->failure(SyntaxError::UnterminatedString);
    }

    #[\NoDiscard]
    private function parseDoubleQuoted(): DecodeConfigurationFailure|string
    {
        ++$this->position;
        $value = '';
        $length = strlen($this->source);
        $escapes = ['\\' => '\\', '"' => '"', '$' => '$', 'n' => "\n", 'r' => "\r", 't' => "\t", '0' => "\0"];
        while ($this->position < $length) {
            $char = $this->source[$this->position++];
            if ('"' === $char) {
                return $value;
            }
            if ('$' === $char) {
                return $this->failure(SyntaxError::VariableInString);
            }
            if ('\\' === $char && isset($escapes[$this->source[$this->position] ?? ''])) {
                $char = $escapes[$this->source[$this->position++]];
            }
            $value .= $char;
        }

        return $this->failure(SyntaxError::UnterminatedString);
    }

    /**
     * The scalar wrapped in a one-element array, because it may be null.
     *
     * @return array{null|bool|float|int}|DecodeConfigurationFailure
     */
    #[\NoDiscard]
    private function parseScalar(): array|DecodeConfigurationFailure
    {
        if (1 !== preg_match('/\G(?:true|false|null)\b/i', $this->source, $match, 0, $this->position)
            && 1 !== preg_match('/\G-?\s*\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/', $this->source, $match, 0, $this->position)) {
            return $this->failure(SyntaxError::InvalidValue);
        }
        $this->position += strlen($match[0]);
        $token = strtolower(str_replace(' ', '', $match[0]));

        return [match (true) {
            'true' === $token => true,
            'false' === $token => false,
            'null' === $token => null,
            false !== strpbrk($token, '.eE') => (float) $token,
            default => (int) $token,
        }];
    }

    private function accept(string $token): bool
    {
        $this->skipSpace();
        if (0 !== substr_compare($this->source, $token, $this->position, strlen($token), true)) {
            return false;
        }
        $this->position += strlen($token);

        return true;
    }

    /**
     * Accepts the tokens in this order; fails at the first one missing.
     */
    #[\NoDiscard]
    private function expect(string ...$tokens): ?DecodeConfigurationFailure
    {
        foreach ($tokens as $token) {
            if (!$this->accept($token)) {
                return $this->failure(SyntaxError::MissingToken);
            }
        }

        return null;
    }

    private function skipSpace(): void
    {
        while (1 === preg_match('~\G(?:\s+|//[^\n]*|#[^\n]*|/\*.*?\*/)~s', $this->source, $match, 0, $this->position)) {
            $this->position += strlen($match[0]);
        }
    }

    #[\NoDiscard]
    private function failure(SyntaxError $error): DecodeConfigurationFailure
    {
        return new DecodeConfigurationFailure($error, substr_count(substr($this->source, 0, $this->position), "\n") + 1);
    }
}
