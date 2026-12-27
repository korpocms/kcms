<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\PublicApi;

/**
 * Something the caller's own Bierfamilie lacks.
 */
enum BierfamilieTask
{
    /** No Leibbursch is recorded. */
    case LeibburschMissing;
}
