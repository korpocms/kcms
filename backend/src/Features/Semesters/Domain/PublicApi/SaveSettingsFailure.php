<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SaveSettingsDenied|SaveSettingsRefused */
interface SaveSettingsFailure extends Failure {}
