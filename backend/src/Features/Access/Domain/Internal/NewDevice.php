<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Model\Device;

/**
 * A device that was just added, with its password, which is never
 * available again.
 */
final readonly class NewDevice
{
    public function __construct(
        public Device $device,
        public DevicePassword $password,
    ) {}
}
