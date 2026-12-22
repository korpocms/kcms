<?php

declare(strict_types=1);

namespace Kcms\Features\Birthdays\Domain\PublicApi;

enum BirthdaysBetweenUnavailable implements BirthdaysBetweenFailure
{
    /** The feature that owns members could not read them. */
    case MembersUnavailable;
}
