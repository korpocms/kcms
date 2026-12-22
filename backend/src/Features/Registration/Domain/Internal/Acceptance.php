<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Internal;

use Kcms\Features\Registration\Domain\Extensions\Invitation;

/**
 * An accepted request: its account, member, and decision are committed.
 * The invitation of the account is null if no link could be issued; the
 * acceptance stands all the same.
 */
final readonly class Acceptance
{
    public function __construct(
        public string $accountId,
        public ?Invitation $invitation,
    ) {}
}
