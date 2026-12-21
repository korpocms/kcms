<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the bytes of a signed index are not a well-formed index.
 *
 * @phpstan-sealed IndexMalformed|IndexFieldsMalformed|IndexPackageMalformed
 */
interface ParseIndexFailure extends Failure {}
