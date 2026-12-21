<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a file of a repository could not be read.
 *
 * @phpstan-sealed FetchError|FetchTooManyRedirects|FetchUnexpectedStatus
 */
interface FetchFailure extends Failure {}
