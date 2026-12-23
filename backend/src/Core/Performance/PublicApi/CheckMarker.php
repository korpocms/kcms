<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

/**
 * The checked-hour marker of the production check (ADR 045): the start
 * of the last hour (UTC) the check has judged, or null before its first
 * hour.
 */
final readonly class CheckMarker
{
    public function __construct(public ?\DateTimeImmutable $checkedUntil) {}
}
