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
     * Stores the entries in one batch. On a failure, the log writes them to
     * its fallback sink.
     *
     * @param list<LogEntry> $entries
     */
    #[\NoDiscard]
    public function write(array $entries): ?WriteLogFailure;
}
