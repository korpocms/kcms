<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Extensions;

/**
 * Creates the first administrator at the end of the setup. App/Workflows
 * implements it with the Access feature, which owns the users.
 */
interface FirstAdministratorCreator
{
    /**
     * Null on success.
     */
    #[\NoDiscard]
    public function create(string $email, string $displayName, #[\SensitiveParameter] string $password): ?CreateFirstAdministratorFailure;
}
