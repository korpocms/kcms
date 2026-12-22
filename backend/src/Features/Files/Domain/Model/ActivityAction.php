<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * What an entry of the activity log records (ADR 040).
 */
enum ActivityAction: string
{
    case Delete = 'delete';
    case Replace = 'replace';
    case Move = 'move';
    case Grants = 'grants';
    case Revoke = 'revoke';
}
