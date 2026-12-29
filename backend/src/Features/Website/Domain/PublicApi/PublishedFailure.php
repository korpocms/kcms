<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum PublishedFailure implements Failure
{
    /** No published page is at the address, or no homepage is published. */
    case NotFound;

    /** The stored content of the page cannot be read; the page is logged. */
    case ContentUnreadable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
