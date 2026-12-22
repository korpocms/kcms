<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed ClaimDelayed|ClaimRefused */
interface ClaimFailure extends Failure {}
