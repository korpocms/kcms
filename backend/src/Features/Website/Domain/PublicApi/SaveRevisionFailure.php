<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SaveRevisionDenied|SaveRevisionInvalid|SaveRevisionRefused */
interface SaveRevisionFailure extends Failure {}
