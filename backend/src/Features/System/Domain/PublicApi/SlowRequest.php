<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * A request that took longer than its budget, from its request log
 * entry (ADR 045).
 */
final readonly class SlowRequest
{
    /**
     * @param \DateTimeImmutable $time        when the entry was written
     * @param null|string        $correlation the correlation ID; null when the caller may not read the technical log
     */
    public function __construct(
        public \DateTimeImmutable $time,
        public string $operation,
        public int $durationMs,
        public int $databaseMs,
        public int $queries,
        public int $status,
        public ?string $correlation,
    ) {}
}
