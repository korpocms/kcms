<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

enum SaveDateRefused implements SaveDateFailure
{
    /** No Chargiertermin has this ID. */
    case UnknownDate;

    /** The name is blank. */
    case NameMissing;

    /** The host is not one of the organizations to choose from. */
    case UnknownHost;
}
