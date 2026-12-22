<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed StatusesDenied|StatusesUnavailable */
interface StatusesFailure extends Failure {}
