<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * What became of an invitation: mailed, issued but the mail failed, or
 * not mailed because the installation cannot mail links now.
 */
enum InvitationStatus
{
    case Sent;
    case Failed;
    case Unavailable;
}
