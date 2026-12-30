<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

enum SaveColourRefused implements SaveColourFailure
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
}
