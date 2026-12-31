<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SaveDateDenied|SaveDateRefused|SaveDateUnavailable */
interface SaveDateFailure extends Failure {}
