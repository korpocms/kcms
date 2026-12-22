<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

/**
 * The user who caused a log entry.
 */
final readonly class Actor
{
    /**
     * @param null|string $name the display name, or null if the user was deleted or the names could not be read
     */
    public function __construct(
        public string $id,
        public ?string $name,
    ) {}
}
