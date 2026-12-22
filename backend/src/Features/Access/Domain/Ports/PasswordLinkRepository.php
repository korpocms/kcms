<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Features\Access\Domain\Model\PasswordLink;

/**
 * Password links are expiring rows (ADR 033): reads ignore links whose
 * expiry has passed, whether or not they are deleted yet. An account has
 * at most one link.
 */
interface PasswordLinkRepository
{
    /**
     * Stores the link in place of any older link of its account.
     */
    #[\NoDiscard]
    public function replace(PasswordLink $link): ?ReplacePasswordLinkFailure;

    #[\NoDiscard]
    public function findUnexpired(string $tokenHash, \DateTimeImmutable $now): FindPasswordLinkFailure|PasswordLink;

    /**
     * Deletes the link of the account, if any.
     */
    #[\NoDiscard]
    public function delete(string $userId): ?DeletePasswordLinkFailure;
}
