<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

/**
 * A technical log entry (ADR 035).
 */
final readonly class LogEntryView
{
    /**
     * @param array<string, mixed>      $context the values of the entry
     * @param null|array<string, mixed> $params  the parameters of an activity entry, null for other entries
     * @param null|string               $actor   the user ID of the person who caused the entry
     */
    public function __construct(
        public int $id,
        public \DateTimeImmutable $time,
        public LogLevel $level,
        public string $channel,
        public string $message,
        public array $context,
        public ?string $event,
        public ?array $params,
        public ?string $actor,
        public string $correlation,
        public \DateTimeImmutable $expiresAt,
    ) {}
}
