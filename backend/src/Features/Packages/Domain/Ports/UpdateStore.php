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
     * Inserts or updates the update. Null on success. It writes the whole
     * update, so save one that is pending or abandoned only to start it:
     * request() may have changed it since it was read.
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

    /**
     * Requests the update for an administrator, only if it is still
     * pending or abandoned. Everything else stays, such as its last error.
     * It needs no lock: whatever runs at the same time either sees the
     * request or has already begun the update.
     *
     * @return bool|RequestUpdateFailure whether this caller requested it
     */
    #[\NoDiscard]
    public function request(string $id, \DateTimeImmutable $now): bool|RequestUpdateFailure;

    /**
     * Supersedes the update, only if it is still pending, so a request
     * made since it was read wins.
     *
     * @return bool|SupersedeUpdateFailure whether it was superseded
     */
    #[\NoDiscard]
    public function supersede(string $id, \DateTimeImmutable $now): bool|SupersedeUpdateFailure;
}
