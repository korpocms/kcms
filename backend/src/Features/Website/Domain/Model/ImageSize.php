<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * The files of an uploaded image, each of at most so many pixels on its
 * longer side. Browsers choose among them by the space the image has.
 */
enum ImageSize
{
    case Small;
    case Medium;
    case Large;

    /**
     * @return positive-int
     */
    public function longestSide(): int
    {
        return match ($this) {
            self::Small => 480,
            self::Medium => 960,
            self::Large => 1920,
        };
    }
}
