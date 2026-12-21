<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

/**
 * Writes entries to PHP's error_log(), one JSON object per entry. It is
 * the fallback while no database is configured or reachable, for example
 * during the installation (ADR 035).
 */
final readonly class ErrorLogSink implements FallbackLogSink
{
    public function write(array $entries): void
    {
        foreach ($entries as $entry) {
            error_log('kcms '.json_encode([
                'time' => $entry->time->format(\DateTimeInterface::ATOM),
                'level' => $entry->level,
                'channel' => $entry->channel,
                'message' => $entry->message,
                'context' => $entry->context,
                'event' => $entry->event,
                'params' => $entry->params,
                'actor' => $entry->actor,
                'correlation' => $entry->correlation,
            ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PARTIAL_OUTPUT_ON_ERROR));
        }
    }
}
