<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum CompileErrorsFailure implements Failure
{
    /** The files of the directory cannot be listed. */
    case FilesUnreadable;
}
