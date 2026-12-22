<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

/**
 * Reads stored log entries (ADR 035). The core Database module implements
 * it with the log table; App/Composition passes it to the features that
 * show the log, so Logging does not depend on Database.
 */
interface LogReader
{
    /**
     * The entries the query matches, newest first (id descending), at most
     * its limit.
     *
     * @return list<StoredLogEntry>|ReadLogFailure
     */
    #[\NoDiscard]
    public function read(LogQuery $query): array|ReadLogFailure;

    /**
     * The channels of the stored entries, each once, sorted.
     *
     * @return list<string>|ReadLogChannelsFailure
     */
    #[\NoDiscard]
    public function channels(): array|ReadLogChannelsFailure;
}
