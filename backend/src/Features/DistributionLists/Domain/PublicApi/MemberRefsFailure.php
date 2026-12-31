<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed MemberRefsDenied|MemberRefsRefused */
interface MemberRefsFailure extends Failure {}
