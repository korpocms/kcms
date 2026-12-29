<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum PublishedRevisionFailure implements Failure
{
    /** No page has the slug, it is not published, or no homepage is selected. */
    case NotFound;

    /** The stored content is not in the form this release writes; the page is logged. */
    case CorruptRecord;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
