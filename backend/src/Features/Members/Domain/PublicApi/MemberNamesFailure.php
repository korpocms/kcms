<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed MemberNamesDenied|MemberNamesUnavailable */
interface MemberNamesFailure extends Failure {}
