<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * The unexpired failed logins of one account or client address.
 */
final readonly class FailedLogins
{
    public function __construct(
        public int $count,
        public ?\DateTimeImmutable $lastFailedAt,
    ) {}
}
