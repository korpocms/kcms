<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * Why an account could not be created.
 */
enum UserCreationProblem
{
    case InvalidData;
    case EmailTaken;
}
