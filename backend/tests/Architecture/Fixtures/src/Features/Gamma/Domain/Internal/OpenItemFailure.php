<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

// Forbidden: a failure interface without @phpstan-sealed.
interface OpenItemFailure extends Failure {}
