<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

/**
 * An export of the technical log as a JSON Lines file (ADR 035).
 */
final readonly class LogExport
{
    /**
     * @param string                  $fileName such as kcms-log-20261215-20261221.jsonl
     * @param string                  $body     one JSON object per entry, newest first, each line ending with "\n"
     * @param null|\DateTimeImmutable $cutOffAt the time of the oldest entry in the file if a limit left out older
     *                                          entries that match the filter, otherwise null
     */
    public function __construct(
        public string $fileName,
        public string $body,
        public ?\DateTimeImmutable $cutOffAt,
    ) {}
}
