<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed DeleteDenied|DeleteRefused */
interface DeleteFailure extends Failure {}
