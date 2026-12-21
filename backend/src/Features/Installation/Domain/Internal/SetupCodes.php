<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Internal;

use Kcms\Features\Installation\Domain\Model\SetupCode;

/**
 * Generates setup codes and normalizes what people enter. A code has
 * three groups of four characters from an alphabet without the easily
 * confused 0, O, 1, I, and L: about 59 bits, which the throttle makes
 * impossible to guess.
 */
final readonly class SetupCodes
{
    private const string ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

    private const int GROUPS = 3;

    private const int GROUP_LENGTH = 4;

    public function generate(): SetupCode
    {
        $characters = '';
        for ($i = 0; $i < self::GROUPS * self::GROUP_LENGTH; ++$i) {
            $characters .= self::ALPHABET[random_int(0, strlen(self::ALPHABET) - 1)];
        }

        return new SetupCode(implode('-', str_split($characters, self::GROUP_LENGTH)));
    }

    /**
     * The entered code in normalized form: letter case, spaces, and dashes
     * do not matter. Null if it cannot be a code at all.
     */
    public function normalize(#[\SensitiveParameter] string $input): ?string
    {
        $characters = strtoupper((string) preg_replace('/[\s-]+/', '', $input));
        if ('' === $characters || 1 !== preg_match('/^[A-Z0-9]+$/', $characters) || 0 !== strlen($characters) % self::GROUP_LENGTH) {
            return null;
        }

        return implode('-', str_split($characters, self::GROUP_LENGTH));
    }
}
