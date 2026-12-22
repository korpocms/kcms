<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed RequestResetRefused|ResetDelayed */
interface RequestResetFailure extends Failure {}
