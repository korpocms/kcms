<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed CreateDenied|CreateRefused */
interface CreateFailure extends Failure {}
