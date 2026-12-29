<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum UnpublishPageFailure implements Failure
{
    case UnknownPage;

    /** The homepage is never without a published page (ADR 022). */
    case IsHomepage;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
