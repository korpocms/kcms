<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * Which person of a node a condition or sort order means (PRD 011).
 */
enum AuthorField
{
    /** Who uploaded the file or created the directory. */
    case Creator;

    /** Who changed it last, as the file explorer shows under "Geändert von". */
    case Changer;
}
