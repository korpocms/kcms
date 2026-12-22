<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

/**
 * One log entry as a LogReader reads it back (ADR 035), with the id the
 * store gave it. The context and the parameters are decoded from JSON.
 */
final readonly class StoredLogEntry
{
    /**
     * @param array<string, mixed>      $context
     * @param null|array<string, mixed> $params  the parameters of an activity entry, null for other entries
     * @param null|string               $actor   the user ID of the person who caused the entry
     */
    public function __construct(
        public int $id,
        public \DateTimeImmutable $time,
        public string $level,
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
