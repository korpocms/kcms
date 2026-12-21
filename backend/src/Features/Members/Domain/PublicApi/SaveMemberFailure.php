<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SaveMemberDenied|SaveMemberRefused */
interface SaveMemberFailure extends Failure {}
