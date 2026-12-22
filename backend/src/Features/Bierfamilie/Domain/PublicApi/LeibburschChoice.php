<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\PublicApi;

/**
 * A member that can be chosen as Leibbursch.
 */
final readonly class LeibburschChoice
{
    public function __construct(
        public string $memberId,
        public string $name,
    ) {}
}
