<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

use Kcms\Core\Scheduler\PublicApi\Job;
use Kcms\Core\Scheduler\PublicApi\JobResult;
use Kcms\Core\Scheduler\PublicApi\RunJobFailure;
use Kcms\Core\Scheduler\PublicApi\TimeBudget;
use Kcms\Features\Files\Domain\Internal\OperationsService;
use Kcms\Features\Files\Domain\Internal\SweepFailure;
use Psr\Log\LoggerInterface;

/**
 * Deletes stored bytes without a node once a week (ADR 033, ADR 040):
 * those a deletion could not remove, and those of an upload whose row
 * was never written. Bytes younger than a day are left alone, since an
 * upload stores its bytes before it inserts its row.
 */
final readonly class FilesOrphanSweepJob implements Job
{
    public const string ID = 'files.orphan-sweep';

    public const int INTERVAL_SECONDS = 7 * 86400;

    /**
     * @param \Closure(): OperationsService $operations
     */
    public function __construct(
        private \Closure $operations,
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
        $swept = ($this->operations)()->sweep($budget->isExhausted(...));
        if ($swept instanceof SweepFailure) {
            $this->logger->error('Orphaned files not swept', ['failure' => $swept]);

            return RunJobFailure::Failed;
        }

        return $swept ? JobResult::Done : JobResult::MoreWork;
    }
}
