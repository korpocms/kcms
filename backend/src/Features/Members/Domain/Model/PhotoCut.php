<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * Which of a member's two stored photos: the original, or the square
 * the member cut from it for lists and small pictures.
 */
enum PhotoCut
{
    case Original;
    case Square;
}
