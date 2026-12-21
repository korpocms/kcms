<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * A system operation was refused. The message says why, for
 * administrators.
 */
final class SystemFailed extends \RuntimeException
{
    public function __construct(public readonly SystemProblem $problem, string $message, ?\Throwable $previous = null)
    {
        parent::__construct($message, 0, $previous);
    }
}
