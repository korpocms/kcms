<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a release does not run on this server's PHP version.
 */
enum CheckPhpRequirementFailure implements Failure
{
    /** The release needs another PHP version. */
    case NotSatisfied;

    /** The requirement of the release is no valid version constraint. */
    case InvalidConstraint;
}
