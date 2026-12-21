<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A member has a status from a date on, in the form YYYY-MM-DD.
 */
final readonly class StatusChangeView
{
    public function __construct(
        public string $id,
        public string $statusId,
        public string $since,
    ) {}
}
