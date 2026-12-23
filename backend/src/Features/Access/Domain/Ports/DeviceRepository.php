<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Features\Access\Domain\Model\Device;

/**
 * Revoked devices are expiring rows (ADR 033): reads ignore those whose
 * expiry has passed, whether or not they are deleted yet.
 */
interface DeviceRepository
{
    /**
     * Adds an active device unless its account already has $limit active
     * ones. Both happen at once, so parallel calls never exceed it.
     */
    #[\NoDiscard]
    public function addWithinLimit(Device $device, int $limit): ?AddDeviceFailure;

    /**
     * The devices of the account that are not revoked, newest first.
     *
     * @return ActiveDevicesFailure|list<Device>
     */
    #[\NoDiscard]
    public function activeDevices(string $userId): ActiveDevicesFailure|array;

    /**
     * The active or revoked device with this password hash.
     */
    #[\NoDiscard]
    public function findUnexpired(string $passwordHash, \DateTimeImmutable $now): Device|FindDeviceFailure;

    #[\NoDiscard]
    public function touch(string $id, \DateTimeImmutable $lastUsedAt): ?TouchDeviceFailure;

    /**
     * Revokes an active device of the account.
     */
    #[\NoDiscard]
    public function revoke(string $id, string $userId, \DateTimeImmutable $revokedAt, \DateTimeImmutable $expiresAt): ?RevokeDeviceFailure;
}
