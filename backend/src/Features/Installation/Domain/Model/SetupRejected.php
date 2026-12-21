<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

final class SetupRejected extends \RuntimeException
{
    public function __construct(public readonly SetupProblem $problem, string $message)
    {
        parent::__construct($message);
    }
}
