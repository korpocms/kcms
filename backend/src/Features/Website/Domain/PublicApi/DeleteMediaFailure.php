<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed DeleteMediaDenied|DeleteMediaInUse|DeleteMediaRefused */
interface DeleteMediaFailure extends Failure {}
