<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * What failed logins are counted for (ADR 030).
 */
enum LoginAttemptKind: string
{
    case Account = 'account';
    case ClientAddress = 'ip';
}
