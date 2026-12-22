<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Model\FailedLogins;

/**
 * The limit of self-service password resets per e-mail address
 * (ADR 030): at most three within an hour. Requests above it are
 * answered like any other and send nothing, so the limit reveals no
 * account either. Each client address is delayed like failed logins
 * (LoginThrottle) on top of this.
 */
final readonly class ResetThrottle
{
    public const int MAX_REQUESTS = 3;

    public const int MEMORY_SECONDS = 3600;

    /**
     * Whether one more request for the address may send a mail.
     *
     * @param FailedLogins $requests the unexpired requests for the address
     */
    public function allows(FailedLogins $requests): bool
    {
        return $requests->count < self::MAX_REQUESTS;
    }

    /**
     * When a request recorded now is forgotten.
     */
    public function expiresAt(\DateTimeImmutable $now): \DateTimeImmutable
    {
        return $now->modify(sprintf('+%d seconds', self::MEMORY_SECONDS));
    }
}
