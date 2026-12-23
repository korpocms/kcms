<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * The kind of record a result opens.
 */
enum TargetType: string
{
    case Member = 'member';
    case Semester = 'semester';

    /** A member's position in a semester. */
    case Assignment = 'assignment';
    case Directory = 'directory';
    case File = 'file';
}
