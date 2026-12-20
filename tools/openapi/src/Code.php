<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * Lines of generated source with indentation.
 */
final class Code
{
    /** @var list<string> */
    private array $lines = [];

    public function __construct(
        private int $depth = 0,
        private readonly string $indent = '    ',
    ) {}

    public function line(string $line = ''): self
    {
        $this->lines[] = '' === $line ? '' : str_repeat($this->indent, $this->depth).$line;

        return $this;
    }

    /**
     * Writes a line and indents the following ones, e.g. after "if (…) {".
     */
    public function open(string $line): self
    {
        $this->line($line);
        ++$this->depth;

        return $this;
    }

    /**
     * Outdents and writes a line, e.g. "}" or "} else {".
     */
    public function close(string $line = '}'): self
    {
        --$this->depth;

        return $this->line($line);
    }

    /**
     * Outdents, writes a line, and indents again, e.g. "} else {".
     */
    public function continue(string $line): self
    {
        $this->close($line);
        ++$this->depth;

        return $this;
    }

    public function append(self $code): self
    {
        foreach ($code->lines as $line) {
            $this->lines[] = $line;
        }

        return $this;
    }

    public function toString(): string
    {
        return implode("\n", $this->lines)."\n";
    }
}
