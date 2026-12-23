<?php

declare(strict_types=1);

namespace Kcms\Core\TextMatching\Internal;

/**
 * A normalized text that remembers where each of its characters came from
 * in the original, so matches found in the normalized text can be
 * highlighted in the original.
 *
 * Offsets into the original are UTF-16 code units, which is how
 * JavaScript indexes strings: the frontend slices the original string with
 * them. The original is read by grapheme cluster, so a letter with
 * combining marks maps to the letter and its marks together.
 */
final readonly class FoldedText
{
    /**
     * @param string                $text  the normalized text, as Folding::normalize() gives it
     * @param list<array{int, int}> $spans per character of $text, its start and end in the original
     */
    private function __construct(
        public string $text,
        private array $spans,
    ) {}

    public static function of(string $original): self
    {
        preg_match_all('/\X/u', mb_scrub($original, 'UTF-8'), $matches);

        $text = '';
        $spans = [];
        $offset = 0;
        $pendingSpace = null;
        foreach ($matches[0] as $cluster) {
            $length = self::utf16Length($cluster);
            $span = [$offset, $offset + $length];
            $offset += $length;

            $folded = Folding::normalize($cluster);
            if ('' === $folded) {
                $pendingSpace ??= $span;

                continue;
            }
            if (null !== $pendingSpace && '' !== $text) {
                $text .= ' ';
                $spans[] = $pendingSpace;
            }
            $pendingSpace = null;
            foreach (mb_str_split($folded, 1, 'UTF-8') as $character) {
                $text .= $character;
                $spans[] = $span;
            }
        }

        return new self($text, $spans);
    }

    /**
     * The original range of the characters from $start up to $end
     * (exclusive) of the normalized text.
     *
     * @return array{int, int}
     */
    public function originalRange(int $start, int $end): array
    {
        return [$this->spans[$start][0], $this->spans[$end - 1][1]];
    }

    /**
     * The character ranges of the words of the normalized text.
     *
     * @return list<array{int, int}>
     */
    public function wordRanges(): array
    {
        $ranges = [];
        $start = 0;
        foreach ('' === $this->text ? [] : explode(' ', $this->text) as $word) {
            $length = mb_strlen($word, 'UTF-8');
            $ranges[] = [$start, $start + $length];
            $start += $length + 1;
        }

        return $ranges;
    }

    /**
     * The character ranges where the needle occurs in the normalized text,
     * without overlap; with $atWordStart only where it starts a word.
     *
     * @return list<array{int, int}>
     */
    public function occurrences(string $needle, bool $atWordStart): array
    {
        if ('' === $needle) {
            return [];
        }
        $ranges = [];
        $length = mb_strlen($needle, 'UTF-8');
        $byte = strpos($this->text, $needle);
        while (false !== $byte) {
            if (!$atWordStart || 0 === $byte || ' ' === $this->text[$byte - 1]) {
                $start = mb_strlen(substr($this->text, 0, $byte), 'UTF-8');
                $ranges[] = [$start, $start + $length];
                $byte = strpos($this->text, $needle, $byte + strlen($needle));
            } else {
                $byte = strpos($this->text, $needle, $byte + 1);
            }
        }

        return $ranges;
    }

    private static function utf16Length(string $text): int
    {
        return intdiv(strlen(mb_convert_encoding($text, 'UTF-16LE', 'UTF-8')), 2);
    }
}
