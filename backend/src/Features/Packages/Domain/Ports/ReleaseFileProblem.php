<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * What went wrong with the path or value of a ReleaseFileFailed.
 */
enum ReleaseFileProblem
{
    /** The code directory is no absolute path without "..". */
    case InvalidCodeDirectory;

    /** The data directory is no absolute path without "..". */
    case InvalidDataDirectory;

    /** The release ID is invalid. */
    case InvalidReleaseId;

    /** The code directory has no backend/ and public/. */
    case NotReleaseDirectory;

    /** The public/ files of the release cannot be listed. */
    case PublicFilesUnreadable;

    /** A directory of the web root could not be created. */
    case DirectoryNotCreated;

    /** A file of the web root could not be replaced; the disk may be full. */
    case FileNotReplaced;
}
