<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

/**
 * Stores log entries when there is no sink or the sink fails (ADR 035).
 * It is the last resort, so it reports no failure: there is nowhere left
 * to write one to.
 */
interface FallbackLogSink
{
    /**
     * @param list<LogEntry> $entries
     */
    public function write(array $entries): void;
}
