<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Allowed: a sealed failure interface.
 *
 * @phpstan-sealed ItemMissing|ItemLocked
 */
interface FindItemFailure extends Failure {}
