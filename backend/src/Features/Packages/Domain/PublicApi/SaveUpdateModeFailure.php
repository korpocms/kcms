<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SaveUpdateModeDenied|SaveUpdateModeRefused */
interface SaveUpdateModeFailure extends Failure {}
