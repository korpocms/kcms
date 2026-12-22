<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SemestersDenied|SemestersUnavailable */
interface SemestersFailure extends Failure {}
