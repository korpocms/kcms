<?php

declare(strict_types=1);

namespace Kcms\Core\Network\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the transport got no complete response.
 */
enum SendFailure implements Failure
{
    /** The body is larger than allowed; the transfer stopped at the limit. */
    case TooLarge;

    /** The connection to the checked addresses could not be opened. */
    case ConnectionFailed;

    /** The TLS handshake or the certificate check failed. */
    case TlsFailed;

    /** The request took longer than allowed. */
    case TimedOut;

    /** The transfer broke off for another reason. */
    case TransferFailed;
}
