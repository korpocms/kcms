<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

final class AccountRejected extends \RuntimeException
{
    public function __construct(public readonly AccountProblem $problem)
    {
        parent::__construct('Account data rejected: '.$problem->name);
    }
}
