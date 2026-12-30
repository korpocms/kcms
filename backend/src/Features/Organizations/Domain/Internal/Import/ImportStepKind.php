<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Import;

/**
 * What an import does with an entry of the file (PRD 015).
 */
enum ImportStepKind
{
    /** Adds a new organization. */
    case Added;

    /** Changes the fields the file fills of the organization imported earlier with the entry's key. */
    case Changed;

    /** Leaves the organization imported earlier with the entry's key as it is. */
    case Unchanged;

    /** Replaces every field of the one organization without a source that has the entry's name and city. */
    case TakenOver;
}
