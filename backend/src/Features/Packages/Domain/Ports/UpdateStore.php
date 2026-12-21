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
     * @return list<PackageUpdate>
     */
    public function ofPackage(string $packageId): array;

    /**
     * The updates that still need work, oldest first.
     *
     * @return list<PackageUpdate>
     */
    public function open(): array;

    public function find(string $id): ?PackageUpdate;

    public function save(PackageUpdate $update, \DateTimeImmutable $now): void;

    /**
     * Changes the status only if it still is the expected one, so that of
     * two concurrent requests only one settles a verifying update.
     *
     * @return bool whether this caller changed it
     */
    public function claim(string $id, UpdateStatus $expected, UpdateStatus $next, \DateTimeImmutable $now): bool;
}
