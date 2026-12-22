<?php

declare(strict_types=1);

namespace Kcms\Features\Birthdays\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed BirthdaysBetweenDenied|BirthdaysBetweenUnavailable */
interface BirthdaysBetweenFailure extends Failure {}
