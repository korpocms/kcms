<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * What became of an issued password link: mailed to the account holder,
 * issued but the mail failed, or shown to the one who issued it.
 */
enum IssuedLinkOutcome
{
    case Mailed;
    case MailFailed;
    case Shown;
}
