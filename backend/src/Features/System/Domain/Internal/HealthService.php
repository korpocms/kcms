<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Internal;

use Kcms\Core\Performance\PublicApi\AggregateReader;
use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Core\Performance\PublicApi\ReadAggregatesFailure;
use Kcms\Core\Performance\PublicApi\ReadPeaksFailure;
use Kcms\Features\System\Domain\Model\HealthFigures;
use Kcms\Features\System\Domain\Model\WorkerLimit;
use Kcms\Features\System\Domain\Ports\ReadWorkerLimitFailure;
use Kcms\Features\System\Domain\Ports\WorkerLimitStore;
use Psr\Log\LoggerInterface;

/**
 * Reads the health figures of a range and keeps the worker limit
 * (ADR 045).
 */
final readonly class HealthService
{
    /**
     * @param \Closure(string): Budget $budgets          the budget of an operation key
     * @param \Closure(): bool         $showsCorrelation whether the caller may see the correlation IDs of requests
     */
    public function __construct(
        private AggregateReader $aggregates,
        private SlowestRequests $slowest,
        private WorkerLimitStore $workerLimit,
        private \Closure $budgets,
        private \Closure $showsCorrelation,
        private LoggerInterface $logger,
    ) {}

    /**
     * @param \DateTimeImmutable $from the first hour of the range
     * @param \DateTimeImmutable $to   the first hour no longer in it
     */
    #[\NoDiscard]
    public function figures(\DateTimeImmutable $from, \DateTimeImmutable $to): HealthFigures|ReadHealthFailure
    {
        $rows = $this->aggregates->hours($from, $to);
        if ($rows instanceof ReadAggregatesFailure) {
            return $this->unreadable($rows);
        }
        $peaks = $this->aggregates->peaks($from, $to);
        if ($peaks instanceof ReadPeaksFailure) {
            return $this->unreadable($peaks);
        }
        $slowest = $this->slowest->read($from, $to, ($this->showsCorrelation)());
        if ($slowest instanceof ReadSlowestFailure) {
            return ReadHealthFailure::FiguresUnreadable;
        }
        $workerLimit = $this->workerLimit->read();
        if ($workerLimit instanceof ReadWorkerLimitFailure) {
            return ReadHealthFailure::WorkerLimitUnreadable;
        }

        return HealthReportBuilder::build($rows, $peaks, $this->budgets, $workerLimit->workers, $slowest);
    }

    /**
     * Sets the worker limit, or removes it with null.
     */
    #[\NoDiscard]
    public function changeWorkerLimit(?int $workers): ?ChangeWorkerLimitFailure
    {
        if (null !== $workers && !WorkerLimit::isValid($workers)) {
            return ChangeWorkerLimitFailure::Invalid;
        }

        return null === $this->workerLimit->save($workers) ? null : ChangeWorkerLimitFailure::StorageFailed;
    }

    /**
     * How many requests one browser tab may run at once (ADR 051). A
     * worker limit that cannot be read, which the store logs, counts as
     * none: the app must work without it.
     */
    public function parallelRequests(): int
    {
        return WorkerLimit::parallelRequests($this->knownWorkers());
    }

    /**
     * How many large files the installation sends at once (ADR 041). As
     * for parallelRequests(), an unreadable worker limit counts as none.
     */
    public function fileTransfers(): int
    {
        return WorkerLimit::fileTransfers($this->knownWorkers());
    }

    private function knownWorkers(): ?int
    {
        $workerLimit = $this->workerLimit->read();

        return $workerLimit instanceof ReadWorkerLimitFailure ? null : $workerLimit->workers;
    }

    #[\NoDiscard]
    private function unreadable(ReadAggregatesFailure|ReadPeaksFailure $failure): ReadHealthFailure
    {
        $this->logger->error('Health figures not read', ['failure' => $failure]);

        return ReadHealthFailure::FiguresUnreadable;
    }
}
