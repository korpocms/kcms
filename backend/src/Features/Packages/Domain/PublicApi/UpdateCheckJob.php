<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

use Kcms\Core\Scheduler\PublicApi\Job;
use Kcms\Core\Scheduler\PublicApi\JobResult;
use Kcms\Core\Scheduler\PublicApi\RunJobFailure;
use Kcms\Core\Scheduler\PublicApi\TimeBudget;
use Kcms\Features\Packages\Domain\Internal\UpdateCheck;
use Psr\Log\LoggerInterface;
use Random\RandomException;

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
    public function __construct(
        private \Closure $check,
        private LoggerInterface $logger,
    ) {}

    public function id(): string
    {
        return self::ID;
    }

    public function interval(): int
    {
        return self::INTERVAL_SECONDS;
    }

    #[\NoDiscard]
    public function run(TimeBudget $budget): JobResult|RunJobFailure
    {
        try {
            ($this->check)()->run();
        } catch (\InvalidArgumentException|\JsonException|RandomException|\RuntimeException|\ValueError $error) {
            // Transitional (ADR 037): Packages is migrated in a later slice.
            $this->logger->error('Update check failed', ['exception' => $error]);

            return RunJobFailure::Failed;
        }

        return JobResult::Done;
    }
}
