<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Extensions;

/**
 * An event photos can belong to, with its first day in the instance's
 * time zone, in the form YYYY-MM-DD.
 */
final readonly class DirectoryEvent
{
    public function __construct(
        public string $id,
        public string $title,
        public string $firstDay,
    ) {}
}
