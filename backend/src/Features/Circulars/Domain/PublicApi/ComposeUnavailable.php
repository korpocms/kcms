<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\PublicApi;

enum ComposeUnavailable implements ComposeFailure
{
    /** Members or the writer could not be read; the error is logged. */
    case Failed;
}
