<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * What the results of a file search sort by (PRD 011).
 */
enum FileSortField: string
{
    /** The best match first; ties newest first. */
    case Relevance = 'relevance';

    /** Directories first, then by name. */
    case Name = 'name';

    /** The last change. */
    case Changed = 'changed';

    /** The name of who changed it last. */
    case ChangedBy = 'changedBy';

    /** The name of who uploaded the file or created the directory. */
    case By = 'by';

    /** The size; directories come last. */
    case Size = 'size';

    /** The upload of a file, the creation of a directory. */
    case Uploaded = 'uploaded';
}
