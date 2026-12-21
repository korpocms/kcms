<?php

declare(strict_types=1);

namespace Kcms\Core\Result\PublicApi;

// The error for bugs (ADR 037), as in backend/src.
class Unrecoverable extends \Error
{
    public function __construct(string $invariant, ?\Throwable $previous = null)
    {
        parent::__construct($invariant, 0, $previous);
    }
}
