<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

/**
 * Creates the account of an accepted request, without a password. The
 * implementation checks the caller's permission to create accounts.
 */
interface AccountCreator
{
    /**
     * @return string the ID of the new account
     *
     * @throws CreationRejected if the data is refused or an account has the e-mail address
     */
    public function createAccount(string $email, string $displayName): string;
}
