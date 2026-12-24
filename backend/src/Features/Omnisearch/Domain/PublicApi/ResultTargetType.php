<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * The kind of record a result opens.
 */
enum ResultTargetType: string
{
    case Member = 'member';
    case Semester = 'semester';
    case Assignment = 'assignment';
    case Directory = 'directory';
    case File = 'file';
}
