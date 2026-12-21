<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

use Kcms\Core\Scheduler\PublicApi\Job;
use Kcms\Core\Scheduler\PublicApi\JobResult;
use Kcms\Core\Scheduler\PublicApi\TimeBudget;
use Kcms\Features\Packages\Domain\Internal\UpdateCheck;

/**
 * Checks the repository sources for updates every six hours (ADR 015,
 * ADR 033).
 */
final readonly class UpdateCheckJob implements Job
{
    public const string ID = 'packages.update-check';

    public const int INTERVAL_SECONDS = 6 * 3600;

    /**
     * @param \Closure(): UpdateCheck $check
     */
    public function __construct(private \Closure $check) {}

    public function id(): string
    {
        return self::ID;
    }

    public function interval(): int
    {
        return self::INTERVAL_SECONDS;
    }

    public function run(TimeBudget $budget): JobResult
    {
        ($this->check)()->run();

        return JobResult::Done;
    }
}
