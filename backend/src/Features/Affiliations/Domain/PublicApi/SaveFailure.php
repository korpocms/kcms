<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SaveDenied|SaveRefused|SaveUnavailable|StepRefused */
interface SaveFailure extends Failure {}
