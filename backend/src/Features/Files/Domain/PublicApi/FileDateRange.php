<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * Days from the first to the last, both included, in the time zone of
 * the instance; either side may be open.
 */
final readonly class FileDateRange
{
    /**
     * @param null|string $from the first day, YYYY-MM-DD
     * @param null|string $to   the last day, YYYY-MM-DD
     */
    public function __construct(
        public ?string $from = null,
        public ?string $to = null,
    ) {}
}
