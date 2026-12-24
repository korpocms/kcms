<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

/**
 * The file of a photo to deliver: a thumbnail for grids, a large one for
 * the large view, or the stored original (ADR 048).
 */
enum PhotoSize: string
{
    case Thumb = 'thumb';
    case Large = 'large';
    case Original = 'original';
}
