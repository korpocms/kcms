<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum AudienceMembersFailure implements Failure
{
    /** The caller may not read them; the caller should hold circulars.send. */
    case Denied;

    /** The owning feature could not read them; the error is logged. */
    case Failed;
}
