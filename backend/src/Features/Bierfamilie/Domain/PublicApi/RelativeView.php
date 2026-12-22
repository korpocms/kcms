<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\PublicApi;

/**
 * A Leibbursch or a Leibfux: the member's ID and display name, and the
 * day of the form YYYY-MM-DD the link began.
 */
final readonly class RelativeView
{
    public function __construct(
        public string $memberId,
        public string $name,
        public string $since,
    ) {}
}
