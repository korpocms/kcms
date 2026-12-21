<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed UsersDenied|UsersUnavailable */
interface UsersFailure extends Failure {}
