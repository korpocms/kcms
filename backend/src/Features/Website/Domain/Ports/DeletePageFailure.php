<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum DeletePageFailure implements Failure
{
    case UnknownPage;

    /** A page is unpublished before it is deleted (ADR 022). */
    case IsPublished;

    case IsHomepage;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
