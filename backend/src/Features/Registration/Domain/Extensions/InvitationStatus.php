<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

/**
 * Whether an invitation was mailed, issued but its mail failed, or not
 * mailed because the installation cannot mail links now.
 */
enum InvitationStatus
{
    case Sent;
    case Failed;
    case Unavailable;
}
