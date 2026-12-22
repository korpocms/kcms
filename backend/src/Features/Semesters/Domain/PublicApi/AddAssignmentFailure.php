<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed AddAssignmentDenied|AddAssignmentRefused */
interface AddAssignmentFailure extends Failure {}
