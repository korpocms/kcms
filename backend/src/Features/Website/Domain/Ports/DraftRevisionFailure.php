<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum DraftRevisionFailure implements Failure
{
    /** No page has the ID or slug. */
    case NotFound;

    /** The stored content is not in the form this release writes; the page is logged. */
    case CorruptRecord;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
