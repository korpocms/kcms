<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Logging\PublicApi\CreateLogQueryFailure;
use Kcms\Core\Logging\PublicApi\LogQuery;
use Kcms\Core\Logging\PublicApi\LogReader;
use Kcms\Core\Logging\PublicApi\ReadLogFailure;
use Kcms\Core\Performance\PublicApi\AggregateReader;
use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Core\Performance\PublicApi\CheckStore;
use Kcms\Core\Performance\PublicApi\HourlyAggregate;
use Kcms\Core\Performance\PublicApi\MarkCheckedFailure;
use Kcms\Core\Performance\PublicApi\ParallelPeak;
use Kcms\Core\Performance\PublicApi\ReadAggregatesFailure;
use Kcms\Core\Performance\PublicApi\ReadCheckMarkerFailure;
use Kcms\Core\Performance\PublicApi\SavePeakFailure;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Core\Scheduler\PublicApi\Job;
use Kcms\Core\Scheduler\PublicApi\JobResult;
use Kcms\Core\Scheduler\PublicApi\RunJobFailure;
use Kcms\Core\Scheduler\PublicApi\TimeBudget;
use Kcms\Features\System\Domain\Internal\BudgetCheck;
use Psr\Log\LoggerInterface;

/**
 * The production check of ADR 045, every 15 minutes: judges each
 * complete hour after the checked-hour marker, oldest first, against the
 * budgets, and stores the hour's peak of parallel requests. An operation
 * over its budget gets one warning per hour on the logger, which writes
 * to the channel "performance". A run stopped by its time budget
 * continues from the marker.
 */
final readonly class PerformanceCheckJob implements Job
{
    public const string ID = 'system.performance-check';

    public const int INTERVAL_SECONDS = 900;

    /** An hour is complete this long after its end, when its late requests have written. */
    private const int COMPLETE_AFTER_SECONDS = 300;

    /** Request log entries are written when a request ends: this much around the hour finds its requests. */
    private const int LOG_MARGIN_SECONDS = 300;

    private const int HOUR_SECONDS = 3600;

    /** The request log entries read per page. */
    private const int LOG_PAGE_SIZE = 1000;

    /**
     * @param \Closure(string): Budget $budgets the budget of an operation key
     */
    public function __construct(
        private AggregateReader $aggregates,
        private CheckStore $checks,
        private LogReader $log,
        private \Closure $budgets,
        private Clock $clock,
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
        $marker = $this->checks->checkedUntil();
        if ($marker instanceof ReadCheckMarkerFailure) {
            $this->logger->error('Performance check failed', ['failure' => $marker]);

            return RunJobFailure::Failed;
        }
        $now = $this->clock->now()->getTimestamp();
        // Without a marker, the check starts with the hour before the
        // current one, so a new installation is not judged for hours
        // before it ran.
        $next = null === $marker->checkedUntil
            ? self::hourStart($now) - self::HOUR_SECONDS
            : $marker->checkedUntil->getTimestamp() + self::HOUR_SECONDS;
        $newestComplete = self::hourStart($now - self::COMPLETE_AFTER_SECONDS) - self::HOUR_SECONDS;

        for ($hour = $next; $hour <= $newestComplete; $hour += self::HOUR_SECONDS) {
            if ($budget->isExhausted()) {
                return JobResult::MoreWork;
            }
            if (!$this->check(self::utc($hour))) {
                return RunJobFailure::Failed;
            }
        }

        return JobResult::Done;
    }

    /**
     * Judges one hour, stores its peak, and moves the marker to it.
     * Whether it succeeded; a failure is logged.
     */
    private function check(\DateTimeImmutable $hour): bool
    {
        $aggregates = $this->aggregates->hours($hour, $hour->modify('+1 hour'));
        if ($aggregates instanceof ReadAggregatesFailure) {
            return $this->failed($aggregates, $hour);
        }
        if ([] !== $aggregates) {
            foreach ($aggregates as $aggregate) {
                $this->judge($aggregate);
            }
            $peak = $this->peak($hour);
            if ($peak instanceof ReadLogFailure) {
                return $this->failed($peak, $hour);
            }
            $saved = $this->checks->savePeak($hour, $peak);
            if ($saved instanceof SavePeakFailure) {
                return $this->failed($saved, $hour);
            }
        }
        $marked = $this->checks->markChecked($hour);
        if ($marked instanceof MarkCheckedFailure) {
            return $this->failed($marked, $hour);
        }

        return true;
    }

    private function judge(HourlyAggregate $aggregate): void
    {
        $budget = ($this->budgets)($aggregate->operation);
        if (false !== BudgetCheck::passes($aggregate, $budget)) {
            return;
        }
        $this->logger->warning('Operation over budget', [
            'operation' => $aggregate->operation,
            'hour' => $aggregate->hour->format(\DateTimeInterface::ATOM),
            'p95Ms' => $aggregate->p95(),
            'budgetMs' => $budget->ms,
            'requests' => $aggregate->requests,
        ]);
    }

    /**
     * The most requests that ran at the same time in the hour, from the
     * start and duration in the request log entries around it. Entries
     * without them are skipped.
     */
    #[\NoDiscard]
    private function peak(\DateTimeImmutable $hour): int|ReadLogFailure
    {
        $intervals = [];
        $before = null;
        do {
            $query = LogQuery::create(
                'debug',
                'request',
                $hour->modify(sprintf('-%d seconds', self::LOG_MARGIN_SECONDS)),
                $hour->modify(sprintf('+%d seconds', self::HOUR_SECONDS + self::LOG_MARGIN_SECONDS)),
                null,
                $before,
                self::LOG_PAGE_SIZE,
            );
            if ($query instanceof CreateLogQueryFailure) {
                throw new Unrecoverable("debug is a PSR-3 level and the page size is positive, but the query was refused as {$query->name}");
            }
            $entries = $this->log->read($query);
            if ($entries instanceof ReadLogFailure) {
                return $entries;
            }
            foreach ($entries as $entry) {
                $startedAt = $entry->context['startedAt'] ?? null;
                $durationMs = $entry->context['durationMs'] ?? null;
                if (is_int($startedAt) && is_int($durationMs)) {
                    $intervals[] = [$startedAt, $startedAt + $durationMs];
                }
                $before = $entry->id;
            }
        } while (self::LOG_PAGE_SIZE === count($entries));
        $fromMs = $hour->getTimestamp() * 1000;

        return ParallelPeak::of($intervals, $fromMs, $fromMs + self::HOUR_SECONDS * 1000);
    }

    private function failed(\UnitEnum $failure, \DateTimeImmutable $hour): false
    {
        $this->logger->error('Performance check failed', ['failure' => $failure, 'hour' => $hour->format(\DateTimeInterface::ATOM)]);

        return false;
    }

    private static function hourStart(int $timestamp): int
    {
        return intdiv($timestamp, self::HOUR_SECONDS) * self::HOUR_SECONDS;
    }

    private static function utc(int $timestamp): \DateTimeImmutable
    {
        return \DateTimeImmutable::createFromTimestamp($timestamp)->setTimezone(new \DateTimeZone('UTC'));
    }
}
