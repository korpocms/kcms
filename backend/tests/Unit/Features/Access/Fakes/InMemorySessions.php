<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Fakes;

use Kcms\Features\Access\Domain\Model\Session;
use Kcms\Features\Access\Domain\Ports\SessionRepository;

final class InMemorySessions implements SessionRepository
{
    /** @var array<string, Session> */
    public array $sessions = [];

    public int $touches = 0;

    public function add(Session $session): void
    {
        $this->sessions[$session->tokenHash] = $session;
    }

    public function unexpired(string $tokenHash, \DateTimeImmutable $now): ?Session
    {
        $session = $this->sessions[$tokenHash] ?? null;

        return null !== $session && $session->expiresAt > $now ? $session : null;
    }

    public function touch(string $tokenHash, \DateTimeImmutable $lastSeenAt, \DateTimeImmutable $expiresAt): void
    {
        ++$this->touches;
        $session = $this->sessions[$tokenHash];
        $this->sessions[$tokenHash] = new Session($tokenHash, $session->userId, $session->createdAt, $lastSeenAt, $expiresAt);
    }

    public function delete(string $tokenHash): void
    {
        unset($this->sessions[$tokenHash]);
    }
}
