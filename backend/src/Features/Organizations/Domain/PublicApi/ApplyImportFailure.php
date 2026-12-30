<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed ApplyImportDenied|ApplyImportInvalid|ApplyImportUnavailable */
interface ApplyImportFailure extends Failure {}
