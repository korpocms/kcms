<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed ChoicesDenied|ChoicesUnavailable */
interface ChoicesFailure extends Failure {}
