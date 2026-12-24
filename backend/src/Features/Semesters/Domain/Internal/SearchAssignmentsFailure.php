<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SearchAssignmentsDenied|SearchAssignmentsUnavailable */
interface SearchAssignmentsFailure extends Failure {}
