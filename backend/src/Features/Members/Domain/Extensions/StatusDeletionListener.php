<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * Told when a status is deleted, so another feature removes what it keeps
 * about the status, such as the grants to the group members.status:<id>
 * (ADR 036). App implements it with that feature's facade. It runs in the
 * transaction that deletes the status: a failure rolls the deletion back,
 * so no grant to a deleted status is left behind.
 */
interface StatusDeletionListener
{
    #[\NoDiscard]
    public function statusDeleted(string $statusId): ?StatusDeletedFailure;
}
