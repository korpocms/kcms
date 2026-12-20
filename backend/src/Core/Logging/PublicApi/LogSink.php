<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

/**
 * Stores log entries (ADR 035). The core Database module implements it
 * with the log table; App/Composition passes the sink to the log, so
 * Logging does not depend on Database.
 */
interface LogSink
{
    /**
     * Stores the entries in one batch.
     *
     * @param list<LogEntry> $entries
     *
     * @throws \Throwable if the entries could not be stored; the log then writes them to its fallback sink
     */
    public function write(array $entries): void;
}
