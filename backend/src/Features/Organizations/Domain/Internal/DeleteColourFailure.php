<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteColourFailure implements Failure
{
    /** No colour has the ID. */
    case UnknownColour;

    /** An organization uses the colour as a stripe, Grund, or Perkussion. */
    case InUse;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
