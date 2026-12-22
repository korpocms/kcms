<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * No link was issued. The implementation logs why.
 */
enum InviteFailure implements Failure
{
    /** The principal lacks a permission the feature that owns accounts checks. */
    case Denied;

    /** The feature that owns accounts refused or failed. */
    case Failed;
}
