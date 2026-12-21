<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed GroupDenied|GroupUnavailable */
interface GroupFailure extends Failure {}
