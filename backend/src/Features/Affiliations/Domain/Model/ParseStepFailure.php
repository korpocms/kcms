<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Model;

use Kcms\Core\Result\PublicApi\Failure;

enum ParseStepFailure implements Failure
{
    /** The semester is none of the calendar. */
    case SemesterInvalid;

    /** The title is blank. */
    case TitleMissing;

    /** The title is longer than Step::MAX_TITLE_LENGTH. */
    case TitleTooLong;

    /** The note is longer than Step::MAX_NOTE_LENGTH. */
    case NoteTooLong;
}
