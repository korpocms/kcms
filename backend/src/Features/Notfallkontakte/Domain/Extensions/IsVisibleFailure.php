<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum IsVisibleFailure implements Failure
{
    /** The feature that owns members could not read them. */
    case Failed;
}
