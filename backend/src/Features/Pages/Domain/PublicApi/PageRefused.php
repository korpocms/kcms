<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Domain\PublicApi;

enum PageRefused implements PageFailure
{
    /** No page has this ID. */
    case UnknownPage;

    /** The stored content of the page cannot be read; the page is logged. */
    case ContentUnreadable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
