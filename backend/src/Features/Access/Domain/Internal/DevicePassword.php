<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Random\RandomException;

/**
 * The password of a device (ADR 046): 24 random characters, 120 bits,
 * shown in six groups of four such as "7k2m-...". The 32 characters leave
 * out i, l, o, and u, so none is mistaken for another when typed. With
 * that many random bits a fast hash is enough.
 */
final readonly class DevicePassword
{
    private const string ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz';

    private const int LENGTH = 24;

    private const string PATTERN = '/^[0-9a-hjkmnp-tv-z]{24}$/D';

    private function __construct(#[\SensitiveParameter] private string $characters) {}

    #[\NoDiscard]
    public static function generate(): GenerateDevicePasswordFailure|self
    {
        try {
            $bytes = random_bytes(self::LENGTH);
        } catch (RandomException) {
            return GenerateDevicePasswordFailure::RandomnessFailed;
        }
        $characters = '';
        foreach (str_split($bytes) as $byte) {
            // 256 is a multiple of 32, so every character is equally likely.
            $characters .= self::ALPHABET[ord($byte) % 32];
        }

        return new self($characters);
    }

    /**
     * The password as someone or an app entered it: dashes, spaces, and
     * upper case make no difference.
     */
    #[\NoDiscard]
    public static function parse(#[\SensitiveParameter] string $input): ParseDevicePasswordFailure|self
    {
        $characters = strtolower(str_replace(['-', ' ', "\t", "\r", "\n", "\u{00A0}"], '', $input));

        return 1 === preg_match(self::PATTERN, $characters) ? new self($characters) : ParseDevicePasswordFailure::Malformed;
    }

    /**
     * The password as it is shown once, in groups joined by dashes.
     */
    public function grouped(): string
    {
        return implode('-', str_split($this->characters, 4));
    }

    /**
     * The hash that is stored, of the password without dashes.
     */
    public function hash(): string
    {
        return hash('sha256', $this->characters);
    }
}
