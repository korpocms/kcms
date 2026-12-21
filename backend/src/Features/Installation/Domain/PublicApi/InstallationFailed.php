<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

/**
 * A setup step was refused. The message says why, for people.
 */
final class InstallationFailed extends \RuntimeException
{
    public function __construct(public readonly InstallationProblem $problem, string $message, ?\Throwable $previous = null)
    {
        parent::__construct($message, 0, $previous);
    }
}
