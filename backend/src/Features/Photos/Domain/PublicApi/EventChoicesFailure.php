<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed EventChoicesDenied|EventChoicesRefused */
interface EventChoicesFailure extends Failure {}
