<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

/**
 * An event to upload photos into, with its first day in the instance's
 * time zone and how many photos it has.
 */
final readonly class EventChoiceView
{
    public function __construct(
        public string $eventId,
        public string $title,
        public string $firstDay,
        public int $photoCount,
    ) {}
}
