<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SearchSourceRefused|UnknownFilter */
interface SearchSourceFailure extends Failure {}
