<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Model;

/**
 * Which log entries to read. Null filters match every entry.
 */
final readonly class EntryFilter
{
    /**
     * @param Level                   $minLevel the least severe level to include
     * @param null|\DateTimeImmutable $from     the earliest time to include
     * @param null|\DateTimeImmutable $to       the first time no longer included
     */
    public function __construct(
        public Level $minLevel,
        public ?string $channel,
        public ?\DateTimeImmutable $from,
        public ?\DateTimeImmutable $to,
        public ?string $correlation,
    ) {}
}
