<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Fakes;

use Kcms\Features\Access\Domain\Model\Session;
use Kcms\Features\Access\Domain\Ports\AddSessionFailure;
use Kcms\Features\Access\Domain\Ports\DeleteSessionFailure;
use Kcms\Features\Access\Domain\Ports\DeleteUserSessionsFailure;
use Kcms\Features\Access\Domain\Ports\FindSessionFailure;
use Kcms\Features\Access\Domain\Ports\SessionRepository;
use Kcms\Features\Access\Domain\Ports\TouchSessionFailure;

final class InMemorySessions implements SessionRepository
{
    /** @var array<string, Session> */
    public array $sessions = [];

    public int $touches = 0;

    /** While true, every call fails as if the database were unreachable. */
    public bool $unavailable = false;

    public function add(Session $session): ?AddSessionFailure
    {
        if ($this->unavailable) {
            return AddSessionFailure::DatabaseFailed;
        }
        $this->sessions[$session->tokenHash] = $session;

        return null;
    }

    public function findUnexpired(string $tokenHash, \DateTimeImmutable $now): FindSessionFailure|Session
    {
        if ($this->unavailable) {
            return FindSessionFailure::DatabaseFailed;
        }
        $session = $this->sessions[$tokenHash] ?? null;

        return null !== $session && $session->expiresAt > $now ? $session : FindSessionFailure::NotFound;
    }

    public function touch(string $tokenHash, \DateTimeImmutable $lastSeenAt, \DateTimeImmutable $expiresAt): ?TouchSessionFailure
    {
        if ($this->unavailable) {
            return TouchSessionFailure::DatabaseFailed;
        }
        ++$this->touches;
        $session = $this->sessions[$tokenHash];
        $this->sessions[$tokenHash] = new Session($tokenHash, $session->userId, $session->createdAt, $lastSeenAt, $expiresAt);

        return null;
    }

    public function delete(string $tokenHash): ?DeleteSessionFailure
    {
        if ($this->unavailable) {
            return DeleteSessionFailure::DatabaseFailed;
        }
        unset($this->sessions[$tokenHash]);

        return null;
    }

    public function deleteForUser(string $userId): ?DeleteUserSessionsFailure
    {
        if ($this->unavailable) {
            return DeleteUserSessionsFailure::DatabaseFailed;
        }
        $this->sessions = array_filter($this->sessions, static fn (Session $session): bool => $session->userId !== $userId);

        return null;
    }
}
