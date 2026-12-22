<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

final readonly class Decoder
{
    /**
     * Forbidden: a @throws tag.
     *
     * @throws \JsonException
     */
    public function decode(string $json): mixed
    {
        return json_decode($json, flags: JSON_THROW_ON_ERROR);
    }

    // Allowed: the exception is caught where it is triggered.
    public function tryDecode(string $json): mixed
    {
        try {
            return json_decode($json, flags: JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return null;
        }
    }
}
