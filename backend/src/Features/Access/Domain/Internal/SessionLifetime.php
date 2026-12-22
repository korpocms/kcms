<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Access\Domain\Model\Session;

/**
 * The session timeouts of ADR 030: a session ends after one day without
 * activity and after 30 days at most. The last activity is written at
 * most every five minutes, not on every request.
 */
final readonly class SessionLifetime
{
    public function __construct(
        public int $idleSeconds = 86400,
        public int $maxSeconds = 2592000,
        public int $touchIntervalSeconds = 300,
    ) {}

    public function expiresAt(\DateTimeImmutable $createdAt, \DateTimeImmutable $lastSeenAt): \DateTimeImmutable
    {
        try {
            return min(
                $lastSeenAt->modify(sprintf('+%d seconds', $this->idleSeconds)),
                $createdAt->modify(sprintf('+%d seconds', $this->maxSeconds)),
            );
        } catch (\DateMalformedStringException $e) {
            throw new Unrecoverable('a whole number of seconds is a valid relative date', $e);
        }
    }

    public function needsTouch(Session $session, \DateTimeImmutable $now): bool
    {
        return $now->getTimestamp() - $session->lastSeenAt->getTimestamp() >= $this->touchIntervalSeconds;
    }
}
