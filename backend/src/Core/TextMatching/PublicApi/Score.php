<?php

declare(strict_types=1);

namespace Kcms\Core\TextMatching\PublicApi;

/**
 * The rank of a search result on the scale all kinds share (ADR 044):
 * the better match kind first, then the smaller edit distance, then the
 * newer record.
 */
final readonly class Score
{
    /** Distances beyond this rank alike in value(). */
    private const int MAX_DISTANCE = 99;

    /**
     * @param int     $distance the summed edit distance of a guess; 0 for other kinds
     * @param ?string $recency  a text that sorts newer records after older ones, such as an
     *                          ISO 8601 date or time in UTC; null ranks after any recency
     */
    public function __construct(
        public MatchKind $kind,
        public int $distance = 0,
        public ?string $recency = null,
    ) {}

    /**
     * Negative when this score ranks before the other, positive when
     * after, 0 when they rank alike. Usable with `usort()`.
     */
    public function compare(self $other): int
    {
        return $other->kind->value <=> $this->kind->value
            ?: $this->distance <=> $other->distance
            ?: self::compareRecency($this->recency, $other->recency);
    }

    /**
     * A number for API responses: higher is better. It never contradicts
     * compare(), but scores that differ only in recency, or in distances
     * beyond 99, share a value.
     */
    public function value(): float
    {
        return $this->kind->value - min(max($this->distance, 0), self::MAX_DISTANCE) / 100;
    }

    private static function compareRecency(?string $mine, ?string $theirs): int
    {
        if (null === $mine || null === $theirs) {
            return (null === $mine) <=> (null === $theirs);
        }

        return strcmp($theirs, $mine) <=> 0;
    }
}
