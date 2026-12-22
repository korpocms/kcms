<?php

declare(strict_types=1);

namespace Kcms\Core\Network\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why get() returned no body.
 *
 * @phpstan-sealed GetError|GetUnexpectedStatus
 */
interface GetFailure extends Failure {}
