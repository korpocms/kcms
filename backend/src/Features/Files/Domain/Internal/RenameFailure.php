<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum RenameFailure implements Failure
{
    /** No directory or file has this ID, or the principal may not read it (ADR 039). */
    case UnknownEntry;

    /** The principal may read the item but not change it. */
    case NotPermitted;

    /** The name is not allowed on Windows, macOS, or Linux. */
    case InvalidName;

    /** The directory already has another directory or file with this name. */
    case NameTaken;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
