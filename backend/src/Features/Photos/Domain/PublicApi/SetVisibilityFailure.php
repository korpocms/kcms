<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SetVisibilityDenied|SetVisibilityRefused */
interface SetVisibilityFailure extends Failure {}
