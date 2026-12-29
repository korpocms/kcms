<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed DraftInvalid|SaveDraftRefused */
interface SaveDraftFailure extends Failure {}
