<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed DeleteDateDenied|DeleteDateRefused|DeleteDateUnavailable */
interface DeleteDateFailure extends Failure {}
