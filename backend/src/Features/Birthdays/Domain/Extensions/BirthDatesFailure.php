<?php

declare(strict_types=1);

namespace Kcms\Features\Birthdays\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed BirthDatesDenied|BirthDatesUnavailable */
interface BirthDatesFailure extends Failure {}
