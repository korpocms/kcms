<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a recipient was refused.
 */
enum ParseRecipientFailure implements Failure
{
    /** The address is no e-mail address. */
    case AddressInvalid;

    /** The name contains line breaks or other control characters. */
    case NameInvalid;
}
