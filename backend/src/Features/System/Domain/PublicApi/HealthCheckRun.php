<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * Neighbouring judged hours with the same result (ADR 045): from the
 * start of the first hour to the end of the last one.
 */
final readonly class HealthCheckRun
{
    public function __construct(
        public \DateTimeImmutable $from,
        public \DateTimeImmutable $to,
        public bool $passed,
    ) {}
}
