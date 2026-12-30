<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

enum DeleteColourRefused implements DeleteColourFailure
{
    /** No colour has the ID. */
    case UnknownColour;

    /** An organization uses the colour as a stripe, Grund, or Perkussion. */
    case InUse;
}
