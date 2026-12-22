<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed ProfileDenied|ProfileRefused|ProfileUnavailable */
interface ProfileFailure extends Failure {}
