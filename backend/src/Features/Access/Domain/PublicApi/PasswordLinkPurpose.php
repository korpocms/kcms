<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * What a password link is for: activation sets the first password of an
 * account, reset replaces the password it has.
 */
enum PasswordLinkPurpose
{
    case Activation;
    case Reset;
}
