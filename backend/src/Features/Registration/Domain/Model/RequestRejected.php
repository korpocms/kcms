<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Model;

final class RequestRejected extends \RuntimeException
{
    public function __construct(public readonly RequestProblem $problem)
    {
        parent::__construct('Registration request rejected: '.$problem->name);
    }
}
