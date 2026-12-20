<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture;

/**
 * The rule matrix of docs/architecture/architecture-enforcement.md: every
 * matrix ID with the runtimes its "Automated in" column names. A "—" in
 * that column means that no architecture rule enforces the row.
 */
final readonly class EnforcementMatrix
{
    public const string PATH = 'docs/architecture/architecture-enforcement.md';
    public const string COLUMN = 'Automated in';
    public const array RUNTIMES = ['PHP', 'TypeScript'];
    private const string NONE = '—';
    private const string MATRIX_ID = '/^ARCH-\d{2}$/';

    /**
     * @param array<string, list<string>> $runtimes runtimes by matrix ID
     */
    private function __construct(private array $runtimes) {}

    public static function fromFile(string $path): self
    {
        $lines = file($path, FILE_IGNORE_NEW_LINES);
        if (false === $lines) {
            throw new \RuntimeException(sprintf('The rule matrix %s cannot be read.', $path));
        }

        $header = null;
        $runtimes = [];
        foreach ($lines as $index => $line) {
            $cells = self::cells($line);
            if ('ID' === ($cells[0] ?? null)) {
                $header = $cells;

                continue;
            }
            if (null === $cells || 1 !== preg_match(self::MATRIX_ID, $cells[0])) {
                continue;
            }
            $column = null === $header ? false : array_search(self::COLUMN, $header, true);
            if (null === $header || false === $column) {
                throw new \UnexpectedValueException(sprintf('%s:%d: the rule matrix needs a header with an "%s" column.', $path, $index + 1, self::COLUMN));
            }
            if (count($cells) !== count($header)) {
                throw new \UnexpectedValueException(sprintf('%s:%d: the row has %d cells, the header %d.', $path, $index + 1, count($cells), count($header)));
            }
            if (isset($runtimes[$cells[0]])) {
                throw new \UnexpectedValueException(sprintf('%s:%d: %s is listed twice.', $path, $index + 1, $cells[0]));
            }
            $runtimes[$cells[0]] = self::runtimes($cells[$column], sprintf('%s:%d', $path, $index + 1));
        }
        if ([] === $runtimes) {
            throw new \UnexpectedValueException(sprintf('%s contains no rule matrix.', $path));
        }

        return new self($runtimes);
    }

    /**
     * @return list<string>
     */
    public function ids(): array
    {
        return array_keys($this->runtimes);
    }

    public function lists(string $matrixId): bool
    {
        return isset($this->runtimes[$matrixId]);
    }

    /**
     * Whether the "Automated in" column of the row names the runtime.
     */
    public function isAutomatedIn(string $matrixId, string $runtime): bool
    {
        return in_array($runtime, $this->runtimes[$matrixId] ?? [], true);
    }

    /**
     * @return null|non-empty-list<string> the trimmed cells of a table row, or null for other lines
     */
    private static function cells(string $line): ?array
    {
        $line = trim($line);
        if (!str_starts_with($line, '|') || !str_ends_with($line, '|')) {
            return null;
        }

        return array_map(trim(...), explode('|', substr($line, 1, -1)));
    }

    /**
     * @return list<string>
     */
    private static function runtimes(string $cell, string $location): array
    {
        if (self::NONE === $cell) {
            return [];
        }
        $runtimes = array_map(trim(...), explode(',', $cell));
        foreach ($runtimes as $runtime) {
            if (!in_array($runtime, self::RUNTIMES, true)) {
                throw new \UnexpectedValueException(sprintf('%s: "%s" is no runtime; use %s, or %s for none.', $location, $runtime, implode(', ', self::RUNTIMES), self::NONE));
            }
        }

        return $runtimes;
    }
}
