<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * What a password link is for (ADR 030): activation sets the first
 * password of an account, reset replaces the password it has.
 */
enum PasswordLinkKind: string
{
    case Activation = 'activation';
    case Reset = 'reset';

    /**
     * The kind a new link for the user gets: activation while the account
     * has no password, else reset.
     */
    public static function for(User $user): self
    {
        return null === $user->passwordHash ? self::Activation : self::Reset;
    }
}
