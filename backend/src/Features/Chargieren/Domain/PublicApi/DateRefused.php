<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

enum DateRefused implements DateFailure
{
    /** No Chargiertermin has this slug, or the caller may not see it (ADR 039). */
    case UnknownDate;
}
