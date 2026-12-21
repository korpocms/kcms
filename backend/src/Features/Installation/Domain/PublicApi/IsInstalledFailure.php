<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum IsInstalledFailure implements Failure
{
    /** The setup record could not be read; the error is logged. */
    case StorageFailed;
}
