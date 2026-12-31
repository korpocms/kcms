<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed ForgetMemberDenied|ForgetMemberUnavailable */
interface ForgetMemberFailure extends Failure {}
