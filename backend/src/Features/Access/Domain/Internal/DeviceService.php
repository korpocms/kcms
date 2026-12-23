<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Access\Domain\Model\Device;
use Kcms\Features\Access\Domain\Ports\ActiveDevicesFailure as LoadActiveDevicesFailure;
use Kcms\Features\Access\Domain\Ports\AddDeviceFailure;
use Kcms\Features\Access\Domain\Ports\DeviceRepository;
use Kcms\Features\Access\Domain\Ports\FindDeviceFailure;
use Kcms\Features\Access\Domain\Ports\RevokeDeviceFailure as EndDeviceFailure;
use Psr\Log\LoggerInterface;

/**
 * Adds, lists, resolves, and revokes the devices of an account that sync
 * contacts (ADR 046). A revoked device stays known for 90 days, so its
 * app still learns that the access has ended.
 */
final readonly class DeviceService
{
    public const int MAX_ACTIVE_DEVICES = 10;

    private const int MAX_NAME_LENGTH = 100;

    private const int TOUCH_INTERVAL_SECONDS = 900;

    private const string REVOKED_LIFETIME = '+90 days';

    public function __construct(
        private DeviceRepository $devices,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function create(string $userId, string $name): CreateDeviceFailure|NewDevice
    {
        $name = trim($name);
        if ('' === $name || mb_strlen($name, 'UTF-8') > self::MAX_NAME_LENGTH) {
            return CreateDeviceFailure::InvalidName;
        }
        $id = Uuid::generate();
        $password = DevicePassword::generate();
        if ($id instanceof GenerateUuidFailure || $password instanceof GenerateDevicePasswordFailure) {
            return CreateDeviceFailure::RandomnessFailed;
        }
        $device = new Device($id, $userId, $name, $password->hash(), $this->clock->now());

        return match ($this->devices->addWithinLimit($device, self::MAX_ACTIVE_DEVICES)) {
            null => new NewDevice($device, $password),
            AddDeviceFailure::TooManyDevices => CreateDeviceFailure::TooManyDevices,
            AddDeviceFailure::UnknownUser => CreateDeviceFailure::UnknownUser,
            AddDeviceFailure::DatabaseFailed => CreateDeviceFailure::DatabaseFailed,
        };
    }

    /**
     * The devices of the account that are not revoked, newest first.
     *
     * @return ActiveDevicesFailure|list<Device>
     */
    #[\NoDiscard]
    public function activeDevices(string $userId): ActiveDevicesFailure|array
    {
        $devices = $this->devices->activeDevices($userId);

        return $devices instanceof LoadActiveDevicesFailure ? ActiveDevicesFailure::DatabaseFailed : $devices;
    }

    /**
     * Revokes a device of the account. One of another account is as
     * unknown as one that is revoked already.
     */
    #[\NoDiscard]
    public function revoke(string $userId, string $id): ?RevokeDeviceFailure
    {
        $now = $this->clock->now();

        return match ($this->devices->revoke($id, $userId, $now, $now->modify(self::REVOKED_LIFETIME))) {
            null => null,
            EndDeviceFailure::NotFound => RevokeDeviceFailure::UnknownDevice,
            EndDeviceFailure::DatabaseFailed => RevokeDeviceFailure::DatabaseFailed,
        };
    }

    /**
     * The active or revoked device of a password. The last use of an
     * active one is written at most every 15 minutes; if that fails, it
     * is only logged, since the sync does not depend on it.
     */
    #[\NoDiscard]
    public function resolve(#[\SensitiveParameter] string $password): Device|ResolveDeviceFailure
    {
        $parsed = DevicePassword::parse($password);
        if ($parsed instanceof ParseDevicePasswordFailure) {
            return ResolveDeviceFailure::UnknownDevice;
        }
        $hash = $parsed->hash();
        $now = $this->clock->now();
        $device = $this->devices->findUnexpired($hash, $now);
        if ($device instanceof FindDeviceFailure) {
            return match ($device) {
                FindDeviceFailure::NotFound => ResolveDeviceFailure::UnknownDevice,
                FindDeviceFailure::DatabaseFailed => ResolveDeviceFailure::DatabaseFailed,
            };
        }
        if (!hash_equals($device->passwordHash, $hash)) {
            return ResolveDeviceFailure::UnknownDevice;
        }
        if (null === $device->revokedAt && self::needsTouch($device, $now)) {
            $untouched = $this->devices->touch($device->id, $now);
            if (null !== $untouched) {
                $this->logger->warning('Last use of a device not stored', ['device' => $device->id, 'failure' => $untouched]);
            }
        }

        return $device;
    }

    private static function needsTouch(Device $device, \DateTimeImmutable $now): bool
    {
        return null === $device->lastUsedAt || $now->getTimestamp() - $device->lastUsedAt->getTimestamp() >= self::TOUCH_INTERVAL_SECONDS;
    }
}
