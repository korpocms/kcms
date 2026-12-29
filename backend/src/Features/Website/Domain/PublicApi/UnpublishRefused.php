<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

enum UnpublishRefused implements UnpublishFailure
{
    /** No page has this ID. */
    case UnknownPage;

    /** The homepage stays published and is never deleted (ADR 022). */
    case IsHomepage;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
