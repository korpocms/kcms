<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\PublicApi;

/**
 * A member's KV number, null without one.
 */
final readonly class KvNumberView
{
    public function __construct(
        public ?string $kvNumber,
    ) {}
}
