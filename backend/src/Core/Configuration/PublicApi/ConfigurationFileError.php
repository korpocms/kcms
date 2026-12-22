<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

enum ConfigurationFileError implements ReadConfigurationFailure
{
    /** The file exists, but PHP cannot read it, for example for lack of permission. */
    case Unreadable;
}
