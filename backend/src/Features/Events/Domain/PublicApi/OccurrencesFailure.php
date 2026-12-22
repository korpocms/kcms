<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed OccurrencesDenied|OccurrencesRefused */
interface OccurrencesFailure extends Failure {}
