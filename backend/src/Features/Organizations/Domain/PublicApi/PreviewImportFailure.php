<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed PreviewImportDenied|PreviewImportInvalid|PreviewImportUnavailable */
interface PreviewImportFailure extends Failure {}
