<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\Internal;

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
     * @return array<mixed>
     *
     * @throws \UnexpectedValueException if the source is not a PHP file returning an array literal
     */
    public static function decode(string $source): array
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
            throw new \InvalidArgumentException(sprintf('Cannot store the non-finite number in %s.', $where));
        }
        if (null !== $value && !is_scalar($value)) {
            throw new \InvalidArgumentException(sprintf('Cannot store a value of type %s in %s.', get_debug_type($value), $where));
        }
    }

    /**
     * @return array<mixed>
     */
    private function parseFile(): array
    {
        $this->expect('<?php');
        $this->skipSpace();
        if ($this->accept('declare')) {
            $this->expect('(');
            $this->expect('strict_types');
            $this->expect('=');
            $this->expect('1');
            $this->expect(')');
            $this->expect(';');
        }
        $this->expect('return');
        $value = $this->parseArray();
        $this->expect(';');
        $this->skipSpace();
        if ($this->position !== strlen($this->source)) {
            throw $this->error('end of file');
        }

        return $value;
    }

    private function parseValue(): mixed
    {
        $this->skipSpace();
        $char = $this->source[$this->position] ?? '';

        return match (true) {
            '[' === $char, 0 === substr_compare($this->source, 'array', $this->position, 5, true) => $this->parseArray(),
            "'" === $char => $this->parseSingleQuoted(),
            '"' === $char => $this->parseDoubleQuoted(),
            default => $this->parseScalar(),
        };
    }

    /**
     * @return array<mixed>
     */
    private function parseArray(): array
    {
        $this->skipSpace();
        if ($this->accept('[')) {
            $close = ']';
        } else {
            $this->expect('array');
            $this->expect('(');
            $close = ')';
        }

        $values = [];
        while (!$this->accept($close)) {
            $first = $this->parseValue();
            if ($this->accept('=>')) {
                if (!is_int($first) && !is_string($first)) {
                    throw $this->error('an integer or string key');
                }
                $values[$first] = $this->parseValue();
            } else {
                $values[] = $first;
            }
            if (!$this->accept(',')) {
                $this->expect($close);

                break;
            }
        }

        return $values;
    }

    private function parseSingleQuoted(): string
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

        throw $this->error('the end of the string');
    }

    private function parseDoubleQuoted(): string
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
                throw $this->error('a string without variables');
            }
            if ('\\' === $char && isset($escapes[$this->source[$this->position] ?? ''])) {
                $char = $escapes[$this->source[$this->position++]];
            }
            $value .= $char;
        }

        throw $this->error('the end of the string');
    }

    private function parseScalar(): bool|float|int|null
    {
        if (1 !== preg_match('/\G(?:true|false|null)\b/i', $this->source, $match, 0, $this->position)
            && 1 !== preg_match('/\G-?\s*\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/', $this->source, $match, 0, $this->position)) {
            throw $this->error('a value');
        }
        $this->position += strlen($match[0]);
        $token = strtolower(str_replace(' ', '', $match[0]));

        return match (true) {
            'true' === $token => true,
            'false' === $token => false,
            'null' === $token => null,
            false !== strpbrk($token, '.eE') => (float) $token,
            default => (int) $token,
        };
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

    private function expect(string $token): void
    {
        if (!$this->accept($token)) {
            throw $this->error(sprintf('"%s"', $token));
        }
    }

    private function skipSpace(): void
    {
        while (1 === preg_match('~\G(?:\s+|//[^\n]*|#[^\n]*|/\*.*?\*/)~s', $this->source, $match, 0, $this->position)) {
            $this->position += strlen($match[0]);
        }
    }

    private function error(string $expected): \UnexpectedValueException
    {
        return new \UnexpectedValueException(sprintf('Expected %s at offset %d of the configuration file.', $expected, $this->position));
    }
}
