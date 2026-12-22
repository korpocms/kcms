<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed ReorderPositionsDenied|ReorderPositionsUnavailable */
interface ReorderPositionsFailure extends Failure {}
