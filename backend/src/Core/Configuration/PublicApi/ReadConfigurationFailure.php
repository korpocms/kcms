<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a configuration file that exists could not be read.
 *
 * @phpstan-sealed ConfigurationFileError|ConfigurationMalformed
 */
interface ReadConfigurationFailure extends Failure {}
