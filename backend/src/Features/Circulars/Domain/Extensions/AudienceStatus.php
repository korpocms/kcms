<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Extensions;

/**
 * A member status recipients are chosen by.
 */
final readonly class AudienceStatus
{
    public function __construct(
        public string $id,
        public string $name,
    ) {}
}
