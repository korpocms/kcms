<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * How a group's access to a directory changed.
 */
final readonly class ActivityGroupChangeView
{
    /**
     * @param string      $name   empty if the group no longer exists
     * @param null|string $before read, write, or null for no access
     * @param null|string $after  read, write, or null for no access
     */
    public function __construct(
        public string $name,
        public ?string $before,
        public ?string $after,
    ) {}
}
