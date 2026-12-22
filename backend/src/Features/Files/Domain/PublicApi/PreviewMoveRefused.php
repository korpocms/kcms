<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum PreviewMoveRefused implements PreviewMoveFailure
{
    /** No directory or file has this ID, or the principal may not read it (ADR 039). */
    case UnknownEntry;

    /** A directory would move into itself or below itself. */
    case MoveIntoOwnSubtree;

    /** Another feature could not be asked; the error is logged. */
    case Unavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
