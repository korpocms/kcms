<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

use Kcms\Core\Scheduler\PublicApi\Job;
use Kcms\Core\Scheduler\PublicApi\JobResult;
use Kcms\Core\Scheduler\PublicApi\RunJobFailure;
use Kcms\Core\Scheduler\PublicApi\TimeBudget;
use Kcms\Features\Packages\Domain\Internal\UpdateRunner;
use Psr\Log\LoggerInterface;
use Random\RandomException;

/**
 * Continues open updates step by step (ADR 018, ADR 033). A step starts
 * only while enough of the budget is left; while an update is open, the
 * job asks to run again at the next trigger, so the pause notice drives
 * the update to its end.
 */
final readonly class UpdateRunJob implements Job
{
    public const string ID = 'packages.update-run';

    public const int INTERVAL_SECONDS = 60;

    /** The budget a step needs at least: steps are short, but a snapshot or a migration may take seconds. */
    public const float MIN_STEP_SECONDS = 5.0;

    /**
     * @param \Closure(): UpdateRunner $runner
     */
    public function __construct(
        private \Closure $runner,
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
            $more = ($this->runner)()->run(static fn (): bool => $budget->remainingSeconds() >= self::MIN_STEP_SECONDS);
        } catch (\InvalidArgumentException|\JsonException|RandomException|\RuntimeException|\ValueError $error) {
            // Transitional (ADR 037): Packages is migrated in a later slice.
            $this->logger->error('Update run failed', ['exception' => $error]);

            return RunJobFailure::Failed;
        }

        return $more ? JobResult::MoreWork : JobResult::Done;
    }
}
