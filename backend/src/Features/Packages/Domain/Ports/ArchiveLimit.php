<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * The limit an ArchiveLimitExceeded is about.
 */
enum ArchiveLimit
{
    /** The number of entries. */
    case Entries;

    /** The bytes all entries extract to. */
    case ExtractedBytes;
}
