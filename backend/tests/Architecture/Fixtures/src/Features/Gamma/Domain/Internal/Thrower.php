<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;

final readonly class Thrower
{
    public function count(int $items): int
    {
        if ($items < 0) {
            throw new \RuntimeException('negative'); // Forbidden: not Unrecoverable.
        }
        if ($items > 100) {
            throw new WiringBroken('the container passes at most 100 items'); // Allowed: a subclass of Unrecoverable.
        }

        return $items ?: throw new Unrecoverable('callers pass at least one item'); // Allowed.
    }
}
