<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\DataAccess;

use Kcms\Core\Result\PublicApi\Failure;

enum RunDoctrineWorkFailure implements Failure
{
    /** The entity manager could not be created or Doctrine failed; the error is logged. */
    case DatabaseFailed;
}
