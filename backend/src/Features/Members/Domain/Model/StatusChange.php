<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * A member has a status from a date on, in the form YYYY-MM-DD. The
 * status in effect is the latest change on or before a day.
 */
final readonly class StatusChange
{
    public function __construct(
        public string $id,
        public string $statusId,
        public string $since,
    ) {}
}
