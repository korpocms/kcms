<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Model;

/**
 * The files of a photo, each a JPEG of at most so many pixels on its
 * longer side (ADR 048).
 */
enum ImageSize
{
    case Thumb;
    case Large;
    case Original;

    /**
     * @return positive-int
     */
    public function longestSide(): int
    {
        return match ($this) {
            self::Thumb => 480,
            self::Large => 1600,
            self::Original => 3000,
        };
    }
}
