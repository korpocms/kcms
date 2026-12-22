<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Internal;

use Kcms\Features\Circulars\Domain\Extensions\AudienceStatus;

/**
 * A status with the number of its current members, address or not.
 */
final readonly class StatusCount
{
    public function __construct(
        public AudienceStatus $status,
        public int $members,
    ) {}
}
