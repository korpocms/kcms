<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

/**
 * Why a step of a membership cannot be saved.
 */
enum StepRejection
{
    /** The semester is none of the calendar. */
    case SemesterInvalid;

    /** The title is blank or too long. */
    case TitleInvalid;

    /** The note is too long. */
    case NoteTooLong;
}
