<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * The roles every installation has and that cannot be deleted.
 */
enum BuiltinRole: string
{
    /**
     * Held by every principal, anonymous or not (ADR 030). It may hold
     * only permissions that the spec marks as grantable to visitors.
     */
    case Visitor = 'visitor';

    /**
     * Holds every registered permission implicitly, including permissions
     * of plugins installed later (ADR 030).
     */
    case Administrator = 'administrator';
}
