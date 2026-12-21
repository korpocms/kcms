<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed ClaimRefused|ClaimThrottled */
interface ClaimFailure extends Failure {}
