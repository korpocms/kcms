<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\PublicApi;

/**
 * Why a KV number was refused.
 */
enum KvNumberProblem
{
    case Malformed;
    case Taken;
}
