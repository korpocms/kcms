<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SendCircularDenied|SendCircularRefused */
interface SendCircularFailure extends Failure {}
