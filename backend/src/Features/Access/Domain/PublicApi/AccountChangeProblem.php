<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * Why a change of an account was refused.
 */
enum AccountChangeProblem
{
    case UnknownUser;
    case LastAdministrator;
    case OwnAdministration;
}
