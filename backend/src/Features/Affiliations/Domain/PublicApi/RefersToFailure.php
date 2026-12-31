<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed RefersToDenied|RefersToUnavailable */
interface RefersToFailure extends Failure {}
