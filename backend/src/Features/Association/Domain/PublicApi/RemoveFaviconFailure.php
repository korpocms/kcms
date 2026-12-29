<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed RemoveFaviconDenied|RemoveFaviconRefused */
interface RemoveFaviconFailure extends Failure {}
