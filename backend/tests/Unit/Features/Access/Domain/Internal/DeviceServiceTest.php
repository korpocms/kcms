<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\ActiveDevicesFailure;
use Kcms\Features\Access\Domain\Internal\CreateDeviceFailure;
use Kcms\Features\Access\Domain\Internal\DeviceService;
use Kcms\Features\Access\Domain\Internal\NewDevice;
use Kcms\Features\Access\Domain\Internal\ResolveDeviceFailure;
use Kcms\Features\Access\Domain\Internal\RevokeDeviceFailure;
use Kcms\Features\Access\Domain\Model\Device;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Access\Fakes\InMemoryDevices;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class DeviceServiceTest extends TestCase
{
    private const int NINETY_DAYS = 90 * 86400;

    private FrozenClock $clock;

    private InMemoryDevices $repository;

    private DeviceService $devices;

    protected function setUp(): void
    {
        $this->clock = new FrozenClock();
        $this->repository = new InMemoryDevices();
        $this->devices = new DeviceService($this->repository, $this->clock, new NullLogger());
    }

    public function testAPasswordIsStoredOnlyAsItsHash(): void
    {
        $created = $this->create();

        $stored = $this->repository->devices[$created->device->id];
        self::assertSame(hash('sha256', str_replace('-', '', $created->password->grouped())), $stored->passwordHash);
        self::assertNull($stored->expiresAt, 'An active device never expires.');
        self::assertSame($created->device->id, $this->resolved($created->password->grouped())->id);
    }

    public function testTheNameIsTrimmedAndHasOneToAHundredCharacters(): void
    {
        self::assertSame('Annas iPhone', $this->create(name: "  Annas iPhone\n")->device->name);
        self::assertSame(str_repeat('ü', 100), $this->create(name: str_repeat('ü', 100))->device->name);
        foreach (['', '   ', str_repeat('a', 101)] as $name) {
            self::assertSame(CreateDeviceFailure::InvalidName, $this->devices->create('u-1', $name));
        }
    }

    public function testAnAccountHasAtMostTenActiveDevices(): void
    {
        $first = $this->create();
        for ($i = 1; $i < 10; ++$i) {
            $this->create();
        }

        self::assertSame(CreateDeviceFailure::TooManyDevices, $this->devices->create('u-1', 'Elftes'));
        $this->create('u-2');
        self::assertNull($this->devices->revoke('u-1', $first->device->id));
        $this->create();
    }

    public function testOnlyTheOwnerRevokesADeviceAndOnlyOnce(): void
    {
        $id = $this->create()->device->id;

        self::assertSame(RevokeDeviceFailure::UnknownDevice, $this->devices->revoke('u-2', $id));
        self::assertSame(RevokeDeviceFailure::UnknownDevice, $this->devices->revoke('u-1', 'nobody'));
        self::assertNull($this->devices->revoke('u-1', $id));
        self::assertSame(RevokeDeviceFailure::UnknownDevice, $this->devices->revoke('u-1', $id));
        self::assertSame([], $this->devices->activeDevices('u-1'));
    }

    public function testARevokedDeviceIsKnownForNinetyDays(): void
    {
        $created = $this->create();
        $password = $created->password->grouped();
        self::assertNull($this->devices->revoke('u-1', $created->device->id));

        $this->clock->advance(self::NINETY_DAYS - 1);
        self::assertNotNull($this->resolved($password)->revokedAt);
        self::assertSame(0, $this->repository->touches, 'The use of a revoked device is not recorded.');
        $this->clock->advance(1);
        self::assertSame(ResolveDeviceFailure::UnknownDevice, $this->devices->resolve($password));
    }

    public function testUnknownAndMalformedPasswordsBelongToNoDevice(): void
    {
        $this->create();

        self::assertSame(ResolveDeviceFailure::UnknownDevice, $this->devices->resolve('0123-4567-89ab-cdef-ghjk-mnpq'));
        self::assertSame(ResolveDeviceFailure::UnknownDevice, $this->devices->resolve('secret'));
    }

    public function testTheLastUseIsWrittenAtMostEveryFifteenMinutes(): void
    {
        $created = $this->create();
        $password = $created->password->grouped();

        $this->resolved($password);
        self::assertSame(1, $this->repository->touches);
        self::assertEquals($this->clock->now(), $this->repository->devices[$created->device->id]->lastUsedAt);
        $this->clock->advance(899);
        $this->resolved($password);
        self::assertSame(1, $this->repository->touches);
        $this->clock->advance(1);
        $this->resolved($password);
        self::assertSame(2, $this->repository->touches);
    }

    public function testAFailedWriteOfTheLastUseDoesNotFailTheSync(): void
    {
        $created = $this->create();
        $this->repository->touchFails = true;

        self::assertSame($created->device->id, $this->resolved($created->password->grouped())->id);
        self::assertSame(1, $this->repository->touches);
    }

    public function testAnUnreachableDatabaseIsNoUnknownDevice(): void
    {
        $created = $this->create();
        $this->repository->unavailable = true;

        self::assertSame(ResolveDeviceFailure::DatabaseFailed, $this->devices->resolve($created->password->grouped()));
        self::assertSame(CreateDeviceFailure::DatabaseFailed, $this->devices->create('u-1', 'iPhone'));
        self::assertSame(RevokeDeviceFailure::DatabaseFailed, $this->devices->revoke('u-1', $created->device->id));
        self::assertSame(ActiveDevicesFailure::DatabaseFailed, $this->devices->activeDevices('u-1'));
    }

    private function create(string $userId = 'u-1', string $name = 'iPhone'): NewDevice
    {
        $created = $this->devices->create($userId, $name);
        self::assertInstanceOf(NewDevice::class, $created);

        return $created;
    }

    private function resolved(string $password): Device
    {
        $device = $this->devices->resolve($password);
        self::assertInstanceOf(Device::class, $device);

        return $device;
    }
}
