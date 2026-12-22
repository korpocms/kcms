<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A status a member has had from a day on, YYYY-MM-DD.
 */
final readonly class StatusHistoryEntry
{
    public function __construct(
        public string $statusName,
        public string $since,
    ) {}
}
