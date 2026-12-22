<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Activity\Domain\Model\Entry;
use Kcms\Features\Activity\Domain\Model\ExportBody;

/**
 * Writes log entries as JSON Lines for an export (ADR 035): one compact
 * JSON object per line, newest first. Actors appear by user ID only,
 * never by name, and times as ISO 8601 in UTC. The export holds at most
 * maxEntries entries and maxBytes bytes; older entries beyond either
 * limit are left out, and the body says it was cut.
 */
final readonly class JsonLinesExport
{
    public const int MAX_ENTRIES = 10_000;

    /** 20 MiB. */
    public const int MAX_BYTES = 20_971_520;

    private const int JSON_FLAGS = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PARTIAL_OUTPUT_ON_ERROR;

    public function __construct(
        private int $maxEntries = self::MAX_ENTRIES,
        private int $maxBytes = self::MAX_BYTES,
    ) {}

    /**
     * How many entries to read for an export: one more than it holds
     * tells whether older entries exist.
     */
    public function readLimit(): int
    {
        return $this->maxEntries + 1;
    }

    /**
     * @param list<Entry> $entries newest first, at most readLimit() of them
     */
    public function write(array $entries): ExportBody
    {
        $lines = '';
        $count = 0;
        $oldest = null;
        foreach ($entries as $entry) {
            $line = self::line($entry);
            if ($count >= $this->maxEntries || strlen($lines) + strlen($line) > $this->maxBytes) {
                return new ExportBody($lines, $count, $oldest, true);
            }
            $lines .= $line;
            ++$count;
            $oldest = $entry->time;
        }

        return new ExportBody($lines, $count, $oldest, false);
    }

    /**
     * An ISO 8601 time in UTC, such as 2026-12-22T09:41:00Z.
     */
    public static function time(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z');
    }

    private static function line(Entry $entry): string
    {
        // Partial output writes 0 for a number JSON cannot hold, such as an
        // infinite one a damaged row decoded to, so the entry stays readable.
        $json = json_encode([
            'id' => $entry->id,
            'time' => self::time($entry->time),
            'level' => $entry->level->value,
            'channel' => $entry->channel,
            'message' => $entry->message,
            'context' => (object) $entry->context,
            'event' => $entry->event,
            'params' => null === $entry->params ? null : (object) $entry->params,
            'actor' => $entry->actor,
            'correlation' => $entry->correlation,
            'expiresAt' => self::time($entry->expiresAt),
        ], self::JSON_FLAGS);
        if (false === $json) {
            throw new Unrecoverable('log entries decoded from JSON always encode with partial output');
        }

        return $json."\n";
    }
}
