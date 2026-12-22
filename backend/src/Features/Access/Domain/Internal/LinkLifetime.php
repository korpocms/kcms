<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

/**
 * How long password links stay valid (ADR 030). Links that someone
 * issues for an account, and invitations, wait for days in an inbox; a
 * reset the account holder asks for is used at once.
 */
final class LinkLifetime
{
    /** Links issued by someone with the permission, and invitations. */
    public const int ISSUED_SECONDS = 7 * 24 * 3600;

    /** Reset links the account holder asks for. */
    public const int SELF_SERVICE_RESET_SECONDS = 3600;

    private function __construct() {}
}
