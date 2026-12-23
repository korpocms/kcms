<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * The date of a result a date range compares (ADR 042).
 */
enum DateField: string
{
    /** The start of a semester, also for its Chargen und Ämter. */
    case Start = 'start';

    /** The end of a semester. */
    case End = 'end';

    /** The upload of a file, the creation of a folder. */
    case Uploaded = 'uploaded';

    /** The last change of a file or folder. */
    case Changed = 'changed';
}
