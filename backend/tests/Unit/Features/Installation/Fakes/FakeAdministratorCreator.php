<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Fakes;

use Kcms\Features\Installation\Domain\Extensions\CreateFirstAdministratorFailure;
use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorCreator;

/**
 * Creates one administrator; rejects every later one, as Access does.
 */
final class FakeAdministratorCreator implements FirstAdministratorCreator
{
    /** @var list<string> */
    public array $created = [];

    public ?CreateFirstAdministratorFailure $failure = null;

    public function create(string $email, string $displayName, #[\SensitiveParameter] string $password): ?CreateFirstAdministratorFailure
    {
        if (null !== $this->failure) {
            return $this->failure;
        }
        if ([] !== $this->created) {
            return CreateFirstAdministratorFailure::UsersExist;
        }
        $this->created[] = $email;

        return null;
    }
}
