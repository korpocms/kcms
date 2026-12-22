<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SetKvNumberDenied|SetKvNumberRefused */
interface SetKvNumberFailure extends Failure {}
