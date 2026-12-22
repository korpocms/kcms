<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Model;

/**
 * The body of a log export: the entries as JSON Lines, newest first.
 */
final readonly class ExportBody
{
    /**
     * @param string                  $lines  one JSON object per entry, each line ending with "\n"
     * @param int                     $count  how many entries the lines hold
     * @param null|\DateTimeImmutable $oldest the time of the oldest entry in the lines, or null without entries
     * @param bool                    $cut    whether a limit left out older entries that match the filter
     */
    public function __construct(
        public string $lines,
        public int $count,
        public ?\DateTimeImmutable $oldest,
        public bool $cut,
    ) {}
}
