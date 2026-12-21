<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;

/**
 * The time a scheduler run may use (ADR 033). Jobs check it between
 * steps and stop starting new work once it is exhausted.
 */
final readonly class TimeBudget
{
    /**
     * The seconds kept free before max_execution_time, so a run never
     * reaches the limit while it saves its progress.
     */
    public const int SAFETY_MARGIN_SECONDS = 5;

    private function __construct(
        private Clock $clock,
        private float $deadline,
    ) {}

    /**
     * A budget of the given seconds from now.
     */
    public static function of(Clock $clock, float $seconds): self
    {
        return new self($clock, self::timestamp($clock) + max(0.0, $seconds));
    }

    /**
     * The budget of a run in this process: the given seconds, but always
     * ending before max_execution_time, which counts from the start of the
     * request. A limit of 0 means no limit, as on the command line.
     *
     * @param float $elapsedSeconds the seconds the process has already run
     */
    public static function forProcess(Clock $clock, int $seconds, int $maxExecutionTime, float $elapsedSeconds): self
    {
        $available = (float) $seconds;
        if ($maxExecutionTime > 0) {
            $available = min($available, $maxExecutionTime - self::SAFETY_MARGIN_SECONDS - $elapsedSeconds);
        }

        return self::of($clock, $available);
    }

    public function remainingSeconds(): float
    {
        return max(0.0, $this->deadline - self::timestamp($this->clock));
    }

    public function isExhausted(): bool
    {
        return $this->remainingSeconds() <= 0.0;
    }

    private static function timestamp(Clock $clock): float
    {
        return (float) $clock->now()->format('U.u');
    }
}
