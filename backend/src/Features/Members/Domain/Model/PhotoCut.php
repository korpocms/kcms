<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * Which of a member's two stored photos: the whole photo, or the square
 * the member cut from it for lists and small pictures.
 */
enum PhotoCut
{
    case Full;
    case Square;
}
