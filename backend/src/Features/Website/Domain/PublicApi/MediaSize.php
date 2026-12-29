<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Features\Website\Domain\Model\ImageSize;

/**
 * The size of an image to deliver.
 */
enum MediaSize: string
{
    case Small = 'small';
    case Medium = 'medium';
    case Large = 'large';

    public function imageSize(): ImageSize
    {
        return match ($this) {
            self::Small => ImageSize::Small,
            self::Medium => ImageSize::Medium,
            self::Large => ImageSize::Large,
        };
    }
}
