<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

/**
 * Which technical log entries to list. Null filters match every entry.
 */
final readonly class LogFilter
{
    /**
     * @param LogLevel                $minLevel    the least severe level to include
     * @param null|string             $channel     only entries of this channel
     * @param null|\DateTimeImmutable $from        the earliest time to include
     * @param null|\DateTimeImmutable $to          the first time no longer included
     * @param null|string             $correlation only entries of the request or job with this correlation ID
     */
    public function __construct(
        public LogLevel $minLevel,
        public ?string $channel = null,
        public ?\DateTimeImmutable $from = null,
        public ?\DateTimeImmutable $to = null,
        public ?string $correlation = null,
    ) {}
}
