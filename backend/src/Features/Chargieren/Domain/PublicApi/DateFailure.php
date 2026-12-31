<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed DateDenied|DateRefused|DateUnavailable */
interface DateFailure extends Failure {}
