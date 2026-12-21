<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\PublicApi;

/**
 * A KV number was refused. The message says why.
 */
final class KvNumberFailed extends \RuntimeException
{
    public function __construct(public readonly KvNumberProblem $problem, string $message, ?\Throwable $previous = null)
    {
        parent::__construct($message, 0, $previous);
    }
}
