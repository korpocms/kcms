<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ParseAccountIdentityFailure implements Failure
{
    case InvalidEmail;
    case InvalidDisplayName;
}
