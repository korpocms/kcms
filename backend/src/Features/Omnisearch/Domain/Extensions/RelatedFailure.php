<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum RelatedFailure implements Failure
{
    /** The caller may not see the related results. */
    case Denied;

    /** The feature could not read them; the error is logged. */
    case Unavailable;
}
