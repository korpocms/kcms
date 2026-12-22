<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Model\PasswordLink;
use Kcms\Features\Access\Domain\Model\User;

/**
 * A valid password link and its account.
 */
final readonly class FoundLink
{
    public function __construct(
        public PasswordLink $link,
        public User $user,
    ) {}
}
