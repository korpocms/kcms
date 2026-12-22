<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed ExportDenied|ExportUnavailable */
interface ExportFailure extends Failure {}
