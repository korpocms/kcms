<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed ReplaceGroupPermissionsRefused|UngrantablePermissions */
interface ReplaceGroupPermissionsFailure extends Failure {}
