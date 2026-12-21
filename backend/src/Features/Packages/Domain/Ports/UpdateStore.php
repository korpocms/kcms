<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;

/**
 * The update runs and their saved progress (ADR 018).
 */
interface UpdateStore
{
    /**
     * Every update of the package, newest first.
     *
     * @return list<PackageUpdate>|UpdatesOfPackageFailure
     */
    #[\NoDiscard]
    public function ofPackage(string $packageId): array|UpdatesOfPackageFailure;

    /**
     * The updates that still need work, oldest first.
     *
     * @return list<PackageUpdate>|OpenUpdatesFailure
     */
    #[\NoDiscard]
    public function open(): array|OpenUpdatesFailure;

    #[\NoDiscard]
    public function find(string $id): FindUpdateFailure|PackageUpdate;

    /**
     * Inserts or updates the update. Null on success.
     */
    #[\NoDiscard]
    public function save(PackageUpdate $update, \DateTimeImmutable $now): ?SaveUpdateFailure;

    /**
     * Changes the status only if it still is the expected one, so that of
     * two concurrent requests only one settles a verifying update.
     *
     * @return bool|ClaimUpdateFailure whether this caller changed it
     */
    #[\NoDiscard]
    public function claim(string $id, UpdateStatus $expected, UpdateStatus $next, \DateTimeImmutable $now): bool|ClaimUpdateFailure;
}
