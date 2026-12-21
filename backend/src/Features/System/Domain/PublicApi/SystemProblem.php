<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * Why a run of the listed jobs was refused.
 */
enum SystemProblem
{
    case UnknownJob;
}
