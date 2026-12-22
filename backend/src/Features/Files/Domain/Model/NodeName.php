<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * The name of a directory or file (ADR 040), stored as typed in Unicode
 * NFC. Names are unique per directory without regard to letter case:
 * key() is the lower-cased NFC name, compared byte for byte, so "Bär"
 * and "Bar" differ.
 */
final readonly class NodeName
{
    /** The longest name in bytes of UTF-8. */
    public const int MAX_BYTES = 255;

    /** Characters Windows refuses in names. */
    private const string FORBIDDEN = '/[\\\\\/:*?"<>|]/u';

    /** Control characters: C0, DEL, and C1. */
    private const string CONTROL = '/[\x{0000}-\x{001F}\x{007F}-\x{009F}]/u';

    /** Device names Windows reserves, also before an extension. */
    private const string RESERVED = '/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\..*)?$/iu';

    private function __construct(private string $value) {}

    #[\NoDiscard]
    public static function parse(string $raw): ParseNodeNameFailure|self
    {
        if ('' === $raw) {
            return ParseNodeNameFailure::Empty;
        }
        if (!mb_check_encoding($raw, 'UTF-8')) {
            return ParseNodeNameFailure::NotUtf8;
        }
        $name = \Normalizer::normalize($raw, \Normalizer::FORM_C);
        if (!is_string($name)) {
            return ParseNodeNameFailure::NotUtf8;
        }
        if (1 === preg_match(self::CONTROL, $name)) {
            return ParseNodeNameFailure::ControlCharacter;
        }
        if (1 === preg_match(self::FORBIDDEN, $name)) {
            return ParseNodeNameFailure::ForbiddenCharacter;
        }
        if (str_starts_with($name, ' ') || str_ends_with($name, ' ')) {
            return ParseNodeNameFailure::SurroundingSpace;
        }
        if (str_ends_with($name, '.')) {
            return ParseNodeNameFailure::TrailingDot;
        }
        if (strlen($name) > self::MAX_BYTES) {
            return ParseNodeNameFailure::TooLong;
        }
        if (1 === preg_match(self::RESERVED, $name)) {
            return ParseNodeNameFailure::Reserved;
        }

        return new self($name);
    }

    /**
     * A name read from the database, which parse() accepted when it was
     * stored.
     */
    public static function fromStored(string $value): self
    {
        return new self($value);
    }

    public function value(): string
    {
        return $this->value;
    }

    /**
     * The key that decides whether two names in one directory are the
     * same: lower case, in NFC, compared byte for byte.
     */
    public function key(): string
    {
        $lower = mb_strtolower($this->value, 'UTF-8');

        // Lower-casing can decompose a character, such as İ into i and a dot above.
        $key = \Normalizer::normalize($lower, \Normalizer::FORM_C);

        return is_string($key) ? $key : $lower;
    }

    /**
     * The name with a number before its extension, for keeping both of
     * two files with one name: "Haushalt (2).xlsx". A name without an
     * extension, or with only a leading dot, gets the number at its end.
     * The stem is shortened so that the result stays within 255 bytes.
     */
    public function numbered(int $number): self
    {
        $dot = strrpos($this->value, '.');
        [$stem, $extension] = false === $dot || 0 === $dot ? [$this->value, ''] : [substr($this->value, 0, $dot), substr($this->value, $dot)];
        $suffix = sprintf(' (%d)', $number);
        $room = self::MAX_BYTES - strlen($suffix) - strlen($extension);
        if (strlen($stem) > $room) {
            $stem = rtrim(mb_strcut($stem, 0, max(0, $room), 'UTF-8'));
        }

        return new self($stem.$suffix.$extension);
    }
}
