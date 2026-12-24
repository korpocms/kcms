<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * A state a result's details point out.
 */
enum DetailFlag: string
{
    /** The member left the association. */
    case Left = 'left';

    /** The member died. */
    case Died = 'died';

    /** The Charge is discharged. */
    case Discharged = 'discharged';
}
