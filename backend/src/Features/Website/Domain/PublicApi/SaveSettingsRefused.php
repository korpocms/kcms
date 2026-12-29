<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

enum SaveSettingsRefused implements SaveSettingsFailure
{
    /** The contact address is no e-mail address. */
    case ContactEmailInvalid;

    /** A homepage is chosen, and there must always be one from then on. */
    case HomepageRequired;

    /** No page has this ID. */
    case UnknownPage;

    /** Visitors do not see the page, so it cannot be the homepage. */
    case NotPublished;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
