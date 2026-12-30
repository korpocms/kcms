<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveColourFailure implements Failure
{
    /** No colour has the ID. */
    case UnknownColour;

    /** The name is blank. */
    case NameMissing;

    /** The adjective is blank. */
    case AdjectiveMissing;

    /** Another colour has the name as its name or as an alias. */
    case NameTaken;

    /** An alias is the colour's own name, or another colour's name or alias. */
    case AliasTaken;

    /** The drawing colour is not a hash sign and six hex digits. */
    case InvalidDrawing;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
