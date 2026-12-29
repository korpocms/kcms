<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Extensions;

/**
 * The feature that knows how many requests the host can take (ADR 051).
 * App implements it with that feature's facade; Access asks it for the
 * session of a signed-in user, so the call must not check the caller's
 * permissions.
 */
interface ParallelRequestLimit
{
    /**
     * How many requests one browser tab may run at once, from 1 to 6.
     */
    public function parallelRequests(): int;
}
