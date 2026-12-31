<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why TransferSlots::take() took no slot.
 */
enum TakeSlotFailure implements Failure
{
    /** Other requests hold every slot. */
    case AllTaken;

    /** The lock files cannot be created or locked on this host. */
    case Unavailable;
}
