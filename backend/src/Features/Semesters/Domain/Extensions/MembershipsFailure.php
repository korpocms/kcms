<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed MembershipsDenied|MembershipsUnavailable */
interface MembershipsFailure extends Failure {}
