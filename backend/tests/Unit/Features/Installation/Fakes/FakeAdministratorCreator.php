<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Fakes;

use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorCreator;
use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorRejected;

/**
 * Creates one administrator; rejects every later one, as Access does.
 */
final class FakeAdministratorCreator implements FirstAdministratorCreator
{
    /** @var list<string> */
    public array $created = [];

    public function create(string $email, string $displayName, #[\SensitiveParameter] string $password): void
    {
        if ([] !== $this->created) {
            throw new FirstAdministratorRejected('The database already has users.');
        }
        $this->created[] = $email;
    }
}
