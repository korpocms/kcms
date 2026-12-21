<?php

declare(strict_types=1);

namespace Kcms\Core\Result\PublicApi;

/**
 * A bug in KCMS's own code: a broken internal invariant, an unreachable
 * branch, or wrong wiring in the composition root. It is never caused by
 * input, stored data, configuration, the environment or the time; those
 * are expected and become a Failure.
 *
 * Nothing catches it except the crash handler of the Kernel, which logs
 * it and ends the request or cron run (ADR 037).
 */
class Unrecoverable extends \Error
{
    /**
     * @param string $invariant the invariant that does not hold, as the message
     */
    public function __construct(string $invariant, ?\Throwable $previous = null)
    {
        parent::__construct($invariant, 0, $previous);
    }
}
