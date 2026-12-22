<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed RequestsDenied|RequestsUnavailable */
interface RequestsFailure extends Failure {}
