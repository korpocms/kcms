<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

enum ListRefused implements ListFailure
{
    /** The range ends before it starts or spans more than 400 days. */
    case InvalidRange;
}
