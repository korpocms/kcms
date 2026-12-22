<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Fakes;

use Kcms\Features\Access\Domain\Model\PasswordLink;
use Kcms\Features\Access\Domain\Ports\DeletePasswordLinkFailure;
use Kcms\Features\Access\Domain\Ports\FindPasswordLinkFailure;
use Kcms\Features\Access\Domain\Ports\PasswordLinkRepository;
use Kcms\Features\Access\Domain\Ports\ReplacePasswordLinkFailure;

final class InMemoryPasswordLinks implements PasswordLinkRepository
{
    /** @var array<string, PasswordLink> by user ID */
    public array $links = [];

    /** While true, every call fails as if the database were unreachable. */
    public bool $unavailable = false;

    public function replace(PasswordLink $link): ?ReplacePasswordLinkFailure
    {
        if ($this->unavailable) {
            return ReplacePasswordLinkFailure::DatabaseFailed;
        }
        $this->links[$link->userId] = $link;

        return null;
    }

    public function findUnexpired(string $tokenHash, \DateTimeImmutable $now): FindPasswordLinkFailure|PasswordLink
    {
        if ($this->unavailable) {
            return FindPasswordLinkFailure::DatabaseFailed;
        }
        foreach ($this->links as $link) {
            if ($link->tokenHash === $tokenHash && $link->expiresAt > $now) {
                return $link;
            }
        }

        return FindPasswordLinkFailure::NotFound;
    }

    public function delete(string $userId): ?DeletePasswordLinkFailure
    {
        if ($this->unavailable) {
            return DeletePasswordLinkFailure::DatabaseFailed;
        }
        unset($this->links[$userId]);

        return null;
    }
}
