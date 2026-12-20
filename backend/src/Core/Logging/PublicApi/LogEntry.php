<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

/**
 * One log entry as a sink stores it (ADR 035). The context and the
 * parameters are already normalized: they hold only JSON-safe values,
 * secrets are redacted, and exceptions are reduced to class, message, and
 * stack trace.
 */
final readonly class LogEntry
{
    /**
     * @param array<string, mixed> $context
     * @param array<string, mixed> $params
     */
    public function __construct(
        public \DateTimeImmutable $time,
        public string $level,
        public string $channel,
        public string $message,
        public array $context,
        public ?string $event,
        public array $params,
        public ?string $actor,
        public string $correlation,
        public \DateTimeImmutable $expiresAt,
    ) {}
}
