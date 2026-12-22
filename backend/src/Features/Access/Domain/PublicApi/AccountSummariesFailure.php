<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed AccountSummariesDenied|AccountSummariesUnavailable */
interface AccountSummariesFailure extends Failure {}
