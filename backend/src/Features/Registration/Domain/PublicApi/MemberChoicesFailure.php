<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed MemberChoicesDenied|MemberChoicesUnavailable */
interface MemberChoicesFailure extends Failure {}
