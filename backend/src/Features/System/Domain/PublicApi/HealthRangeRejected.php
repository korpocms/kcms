<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The range of the Health page was refused.
 */
final readonly class HealthRangeRejected implements Failure
{
    /**
     * @param list<HealthRangeProblem> $problems at least one
     */
    public function __construct(public array $problems) {}
}
