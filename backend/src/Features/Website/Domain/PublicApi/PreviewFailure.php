<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum PreviewFailure implements Failure
{
    /** The principal may not see drafts. */
    case Denied;

    /** No page is at the address. */
    case NotFound;

    /** The stored content of the page cannot be read; the page is logged. */
    case ContentUnreadable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
