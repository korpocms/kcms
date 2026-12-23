<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The results of one check over the range (ADR 045). An hour with fewer
 * than 5 requests is not judged and belongs to no run.
 */
final readonly class HealthCheck
{
    /**
     * @param null|string          $operation the operation key of a budget check
     * @param list<HealthCheckRun> $runs      in time order
     */
    public function __construct(
        public HealthCheckKind $kind,
        public ?string $operation,
        public array $runs,
    ) {}
}
