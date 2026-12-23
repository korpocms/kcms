<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

/**
 * Keeps what the production check of ADR 045 has done: the checked-hour
 * marker and the peaks of parallel requests it computed. Hours are the
 * start of an hour in UTC.
 */
interface CheckStore
{
    /**
     * The last hour the check has judged.
     */
    #[\NoDiscard]
    public function checkedUntil(): CheckMarker|ReadCheckMarkerFailure;

    /**
     * Stores the most parallel requests of the hour; a second call for
     * the same hour replaces the first.
     */
    #[\NoDiscard]
    public function savePeak(\DateTimeImmutable $hour, int $parallelMax): ?SavePeakFailure;

    /**
     * Moves the marker to the hour, which the check has judged.
     */
    #[\NoDiscard]
    public function markChecked(\DateTimeImmutable $hour): ?MarkCheckedFailure;
}
