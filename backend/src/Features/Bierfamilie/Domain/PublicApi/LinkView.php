<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\PublicApi;

/**
 * A member became the Leibfux of a Leibbursch on a day of the form
 * YYYY-MM-DD.
 */
final readonly class LinkView
{
    public function __construct(
        public string $leibfuxId,
        public string $leibfuxName,
        public string $leibburschId,
        public string $leibburschName,
        public string $since,
    ) {}
}
