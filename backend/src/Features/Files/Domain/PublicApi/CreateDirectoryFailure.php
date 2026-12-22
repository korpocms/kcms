<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed CreateDirectoryDenied|CreateDirectoryNameTaken|CreateDirectoryRefused */
interface CreateDirectoryFailure extends Failure {}
