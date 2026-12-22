<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a configuration file could not be deleted.
 */
enum DeleteConfigurationFailure implements Failure
{
    case FileNotDeleted;
}
