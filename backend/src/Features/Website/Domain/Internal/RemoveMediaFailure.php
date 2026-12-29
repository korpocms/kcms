<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed RemoveMediaRefused|MediaInUse */
interface RemoveMediaFailure extends Failure {}
