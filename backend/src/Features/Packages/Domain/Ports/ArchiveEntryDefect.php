<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * What is wrong with the entry of an ArchiveEntryRejected.
 */
enum ArchiveEntryDefect
{
    /** The entry cannot be read. */
    case Unreadable;

    /** An absolute path, a backslash, a control character, or an empty, "." or ".." segment. */
    case UnsafePath;

    case SymbolicLink;

    /** The entry cannot be opened, or its target cannot be created. */
    case NotExtracted;

    /** Writing the entry failed; the disk may be full. */
    case NotWritten;
}
