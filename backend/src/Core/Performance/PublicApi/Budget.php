<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * The budget of an operation (ADR 045): the p95 of its total duration in
 * milliseconds that it should stay within. An operation that takes as
 * long as its file or feed is large has none: it is still measured, but
 * never judged.
 */
final readonly class Budget
{
    public const int DEFAULT_MS = 1000;

    /**
     * @param null|int $ms the budget in milliseconds; none if null
     */
    private function __construct(public ?int $ms) {}

    /**
     * The budget of every operation that declares none of its own.
     */
    public static function default(): self
    {
        return new self(self::DEFAULT_MS);
    }

    public static function of(int $ms): self
    {
        if ($ms <= 0) {
            throw new Unrecoverable(sprintf('A budget is a positive number of milliseconds, not %d.', $ms));
        }

        return new self($ms);
    }

    /**
     * No budget: the operation is never judged.
     */
    public static function none(): self
    {
        return new self(null);
    }

    /**
     * Whether a duration lies above the budget; never without a budget.
     */
    public function exceeds(int $ms): bool
    {
        return null !== $this->ms && $ms > $this->ms;
    }
}
