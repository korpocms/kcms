<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteSetupCodeFailure implements Failure
{
    case FileNotDeleted;
}
