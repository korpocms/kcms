<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SaveMailSettingsDenied|SaveMailSettingsRefused|MailSettingsRejected */
interface SaveMailSettingsFailure extends Failure {}
