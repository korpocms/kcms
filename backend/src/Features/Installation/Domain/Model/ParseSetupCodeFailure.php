<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

use Kcms\Core\Result\PublicApi\Failure;

enum ParseSetupCodeFailure implements Failure
{
    /** The value is not dash-separated groups of four upper-case letters and digits. */
    case Malformed;
}
