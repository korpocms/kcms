<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed CreateDirectoryNameTaken|CreateDirectoryRefused */
interface CreateDirectoryFailure extends Failure {}
