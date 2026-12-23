<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * Which time of a node a condition or sort order means (PRD 011).
 */
enum TimeField
{
    /** The upload of a file, the creation of a directory. */
    case Created;

    /** The last change. */
    case Updated;
}
