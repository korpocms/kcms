<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

/**
 * Receives the duration of every statement sent to the database
 * (ADR 045). The query timing of the Database module reports to it; it
 * never sees the SQL text or the parameters.
 */
interface QueryTimer
{
    public function addQuery(int $nanoseconds): void;
}
