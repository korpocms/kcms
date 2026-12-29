<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed NavigationInvalid|StoreNavigationRefused */
interface StoreNavigationFailure extends Failure {}
