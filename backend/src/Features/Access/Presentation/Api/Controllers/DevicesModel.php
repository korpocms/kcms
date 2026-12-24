<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\DevicesFailure;
use Kcms\Features\Access\Domain\PublicApi\DeviceView;
use Kcms\Features\Access\Presentation\Api\Models\AccessErrorCode;
use Kcms\Features\Access\Presentation\Api\Models\Device;
use Kcms\Features\Access\Presentation\Api\Models\DeviceList;

/**
 * The caller's devices as the operations v1/access.devices.* answer them.
 */
final class DevicesModel
{
    public static function list(AccessFacade $access): Response
    {
        $devices = $access->devices();
        if ($devices instanceof DevicesFailure) {
            $problem = match ($devices) {
                DevicesFailure::NotLoggedIn => Problem::unauthorized(),
                DevicesFailure::DatabaseFailed => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(new DeviceList(array_map(self::device(...), $devices)));
    }

    public static function device(DeviceView $device): Device
    {
        return new Device($device->id, $device->name, self::time($device->createdAt), null === $device->lastUsedAt ? null : self::time($device->lastUsedAt));
    }

    public static function invalidName(): Problem
    {
        return Problem::businessError(AccessErrorCode::InvalidDeviceName->value, 'The name of a device has 1 to 100 characters.');
    }

    public static function tooMany(): Problem
    {
        return Problem::businessError(AccessErrorCode::TooManyDevices->value, 'The account already has 10 devices.');
    }

    public static function unknown(): Problem
    {
        return Problem::businessError(AccessErrorCode::UnknownDevice->value, 'The account has no device with this ID.');
    }

    /**
     * A time in UTC, as the spec's date-time.
     */
    private static function time(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(new \DateTimeZone('UTC'))->format(\DateTimeInterface::ATOM);
    }
}
