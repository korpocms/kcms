<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

use Kcms\Core\Logging\Internal\Levels;

/**
 * Which stored log entries a LogReader returns (ADR 035). Null filters
 * match every entry. Pages go back in time by keyset: before is the id of
 * the last entry of the previous page, and the reader returns only older
 * entries.
 */
final readonly class LogQuery
{
    /**
     * @param list<string> $levels the PSR-3 levels at or above the minimum level
     */
    private function __construct(
        public array $levels,
        public ?string $channel,
        public ?\DateTimeImmutable $from,
        public ?\DateTimeImmutable $to,
        public ?string $correlation,
        public ?int $before,
        public int $limit,
    ) {}

    /**
     * @param string                  $minLevel the least severe PSR-3 level to include
     * @param null|\DateTimeImmutable $from     the earliest time to include
     * @param null|\DateTimeImmutable $to       the first time no longer included
     * @param null|int                $before   only entries with a smaller id
     * @param int                     $limit    the most entries to return
     */
    #[\NoDiscard]
    public static function create(
        string $minLevel,
        ?string $channel,
        ?\DateTimeImmutable $from,
        ?\DateTimeImmutable $to,
        ?string $correlation,
        ?int $before,
        int $limit,
    ): CreateLogQueryFailure|self {
        $levels = Levels::atOrAbove($minLevel);
        if (null === $levels) {
            return CreateLogQueryFailure::UnknownLevel;
        }
        if ($limit < 1) {
            return CreateLogQueryFailure::LimitTooSmall;
        }

        return new self($levels, $channel, $from, $to, $correlation, $before, $limit);
    }
}
