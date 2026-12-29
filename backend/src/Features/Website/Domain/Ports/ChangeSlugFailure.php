<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum ChangeSlugFailure implements Failure
{
    /** No page has this ID. */
    case UnknownPage;

    /** Another page has the slug. */
    case SlugTaken;

    /** Visitors see the page, and the caller may not change what they see. */
    case IsPublished;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
