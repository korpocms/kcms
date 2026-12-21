<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * A plugin operation was refused. The message says why, for
 * administrators.
 */
final class PackagesFailed extends \RuntimeException
{
    public function __construct(public readonly PackagesErrorCode $errorCode, string $message, ?\Throwable $previous = null)
    {
        parent::__construct($message, 0, $previous);
    }
}
