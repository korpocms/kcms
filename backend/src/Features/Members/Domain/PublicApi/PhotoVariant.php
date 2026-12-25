<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * Which of a member's photos: the whole photo, or the square the member
 * cut from it for lists and small pictures.
 */
enum PhotoVariant
{
    case Full;
    case Square;
}
