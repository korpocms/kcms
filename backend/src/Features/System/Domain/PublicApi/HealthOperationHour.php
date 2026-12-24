<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The requests and the p95 of one operation in one hour (ADR 045).
 */
final readonly class HealthOperationHour
{
    public function __construct(
        public \DateTimeImmutable $hour,
        public int $requests,
        public int $p95Ms,
    ) {}
}
