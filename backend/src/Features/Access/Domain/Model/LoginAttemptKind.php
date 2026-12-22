<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * What attempts are counted for (ADR 030): failed logins per account and
 * per client address, and requested password resets per e-mail address
 * and per client address.
 */
enum LoginAttemptKind: string
{
    case Account = 'account';
    case ClientAddress = 'ip';
    case ResetAccount = 'reset';
    case ResetClientAddress = 'reset_ip';
}
