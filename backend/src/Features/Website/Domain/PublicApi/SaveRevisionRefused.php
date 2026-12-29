<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

enum SaveRevisionRefused implements SaveRevisionFailure
{
    /** No page has this ID. */
    case UnknownPage;

    /** Another revision was saved since the one the changes are based on. */
    case Outdated;

    /** The stored content of the page cannot be read; the page is logged. */
    case ContentUnreadable;

    /** The system could not provide random bytes for an ID. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
