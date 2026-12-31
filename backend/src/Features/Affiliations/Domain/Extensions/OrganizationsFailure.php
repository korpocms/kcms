<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum OrganizationsFailure implements Failure
{
    /** The feature that owns the organizations could not read them. */
    case Failed;
}
