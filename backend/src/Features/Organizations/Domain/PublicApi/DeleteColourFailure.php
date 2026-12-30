<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed DeleteColourDenied|DeleteColourRefused|DeleteColourUnavailable */
interface DeleteColourFailure extends Failure {}
