<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

use Kcms\Core\Result\PublicApi\Failure;

enum ParseDatabaseConnectionFailure implements Failure
{
    case EmptyHost;
    case EmptyName;
    case EmptyUser;

    /** The port is not between 1 and 65535. */
    case InvalidPort;
}
