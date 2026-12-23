<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Fakes;

use Kcms\Features\Access\Domain\Model\Device;
use Kcms\Features\Access\Domain\Ports\ActiveDevicesFailure;
use Kcms\Features\Access\Domain\Ports\AddDeviceFailure;
use Kcms\Features\Access\Domain\Ports\DeviceRepository;
use Kcms\Features\Access\Domain\Ports\FindDeviceFailure;
use Kcms\Features\Access\Domain\Ports\RevokeDeviceFailure;
use Kcms\Features\Access\Domain\Ports\TouchDeviceFailure;

final class InMemoryDevices implements DeviceRepository
{
    /** @var array<string, Device> */
    public array $devices = [];

    public int $touches = 0;

    /** While true, every call fails as if the database were unreachable. */
    public bool $unavailable = false;

    /** While true, only writing the last use fails. */
    public bool $touchFails = false;

    public function addWithinLimit(Device $device, int $limit): ?AddDeviceFailure
    {
        if ($this->unavailable) {
            return AddDeviceFailure::DatabaseFailed;
        }
        if (count($this->active($device->userId)) >= $limit) {
            return AddDeviceFailure::TooManyDevices;
        }
        $this->devices[$device->id] = $device;

        return null;
    }

    public function activeDevices(string $userId): ActiveDevicesFailure|array
    {
        return $this->unavailable ? ActiveDevicesFailure::DatabaseFailed : array_reverse($this->active($userId));
    }

    public function findUnexpired(string $passwordHash, \DateTimeImmutable $now): Device|FindDeviceFailure
    {
        if ($this->unavailable) {
            return FindDeviceFailure::DatabaseFailed;
        }
        foreach ($this->devices as $device) {
            if ($device->passwordHash === $passwordHash && (null === $device->expiresAt || $device->expiresAt > $now)) {
                return $device;
            }
        }

        return FindDeviceFailure::NotFound;
    }

    public function touch(string $id, \DateTimeImmutable $lastUsedAt): ?TouchDeviceFailure
    {
        ++$this->touches;
        if ($this->unavailable || $this->touchFails) {
            return TouchDeviceFailure::DatabaseFailed;
        }
        $device = $this->devices[$id];
        $this->devices[$id] = new Device($id, $device->userId, $device->name, $device->passwordHash, $device->createdAt, $lastUsedAt, $device->revokedAt, $device->expiresAt);

        return null;
    }

    public function revoke(string $id, string $userId, \DateTimeImmutable $revokedAt, \DateTimeImmutable $expiresAt): ?RevokeDeviceFailure
    {
        if ($this->unavailable) {
            return RevokeDeviceFailure::DatabaseFailed;
        }
        $device = $this->devices[$id] ?? null;
        if (null === $device || $device->userId !== $userId || null !== $device->revokedAt) {
            return RevokeDeviceFailure::NotFound;
        }
        $this->devices[$id] = new Device($id, $userId, $device->name, $device->passwordHash, $device->createdAt, $device->lastUsedAt, $revokedAt, $expiresAt);

        return null;
    }

    /**
     * @return list<Device>
     */
    private function active(string $userId): array
    {
        return array_values(array_filter($this->devices, static fn (Device $device): bool => $device->userId === $userId && null === $device->revokedAt));
    }
}
