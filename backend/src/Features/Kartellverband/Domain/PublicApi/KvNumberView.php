<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\PublicApi;

/**
 * A member's KV number and the link to the member's page in the KV's
 * internal area, both null without a number.
 */
final readonly class KvNumberView
{
    public function __construct(
        public ?string $kvNumber,
        public ?string $link,
    ) {}
}
