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
     * @throws FirstAdministratorRejected if the data is invalid or users exist already
     */
    public function create(string $email, string $displayName, #[\SensitiveParameter] string $password): void;
}
