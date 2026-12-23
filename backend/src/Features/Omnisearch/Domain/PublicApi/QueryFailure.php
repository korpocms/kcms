<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed QueryDenied|QueryRefused|QueryUnknownFilter */
interface QueryFailure extends Failure {}
