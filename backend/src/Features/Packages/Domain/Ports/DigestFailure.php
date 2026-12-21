<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum DigestFailure implements Failure
{
    /** The file cannot be read. */
    case FileUnreadable;
}
