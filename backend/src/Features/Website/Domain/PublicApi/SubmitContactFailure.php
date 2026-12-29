<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SubmitContactInvalid|SubmitContactThrottled|SubmitContactRefused */
interface SubmitContactFailure extends Failure {}
