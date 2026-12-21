<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

final class AdministratorRejected extends \RuntimeException
{
    public function __construct(public readonly AdministratorProblem $problem)
    {
        parent::__construct('The first administrator was rejected: '.$problem->name);
    }
}
