<?php

declare(strict_types=1);

namespace Kcms\Core\Network\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the guard does not let a request reach its target (ADR 024).
 */
enum CheckTargetFailure implements Failure
{
    /** Plain HTTP to a host that is not allowed as a private host. */
    case NotHttps;

    /** The target is this instance itself. */
    case OwnOrigin;

    /** The host does not resolve to any address. */
    case HostNotResolved;

    /** The host resolves to at least one loopback, private, or reserved address. */
    case NonPublicAddress;
}
