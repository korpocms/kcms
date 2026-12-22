<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SaveRefused|SettingsRejected */
interface SaveFailure extends Failure {}
