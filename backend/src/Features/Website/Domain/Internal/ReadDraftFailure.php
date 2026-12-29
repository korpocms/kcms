<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ReadDraftFailure implements Failure
{
    case UnknownPage;

    /** The stored content of the page cannot be read; the page is logged. */
    case ContentUnreadable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
