<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\AccountService;
use Kcms\Features\Access\Domain\Internal\PasswordHasher;
use Kcms\Features\Access\Domain\Internal\PasswordPolicy;
use Kcms\Features\Access\Domain\Model\AccountProblem;
use Kcms\Features\Access\Domain\Model\AccountRejected;
use Kcms\Features\Access\Domain\Model\BuiltinRole;
use Kcms\Features\Access\Domain\Model\Role;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Access\Fakes\InMemoryRoles;
use Kcms\Tests\Unit\Features\Access\Fakes\InMemoryUsers;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class AccountServiceTest extends TestCase
{
    private InMemoryUsers $users;

    private AccountService $accounts;

    protected function setUp(): void
    {
        $this->users = new InMemoryUsers();
        $roles = new InMemoryRoles([new Role('r-admin', 'Administrator', BuiltinRole::Administrator, [])]);
        $this->accounts = new AccountService($this->users, $roles, new PasswordPolicy(), new PasswordHasher(PASSWORD_BCRYPT), new FrozenClock());
    }

    public function testTheFirstAdministratorHoldsTheAdministratorRole(): void
    {
        $user = $this->accounts->createFirstAdministrator(' Anna@Verein.example ', ' Anna ', 'correct horse battery staple');

        self::assertSame('anna@verein.example', $user->email);
        self::assertSame('Anna', $user->displayName);
        self::assertMatchesRegularExpression('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/', $user->id);
        self::assertSame(['r-admin'], $this->users->roleIds[$user->id]);
    }

    public function testOnlyTheFirstUserCanBeCreatedThisWay(): void
    {
        $this->accounts->createFirstAdministrator('anna@verein.example', 'Anna', 'correct horse battery staple');

        self::assertSame(AccountProblem::UsersExist, $this->problemOf('ben@verein.example', 'Ben', 'correct horse battery staple'));
    }

    public function testInvalidDataIsRejected(): void
    {
        self::assertSame(AccountProblem::InvalidEmail, $this->problemOf('anna', 'Anna', 'correct horse battery staple'));
        self::assertSame(AccountProblem::InvalidDisplayName, $this->problemOf('anna@verein.example', ' ', 'correct horse battery staple'));
        self::assertSame(AccountProblem::PasswordTooShort, $this->problemOf('anna@verein.example', 'Anna', 'too short'));
        self::assertSame(0, $this->users->count());
    }

    private function problemOf(string $email, string $displayName, string $password): ?AccountProblem
    {
        try {
            $this->accounts->createFirstAdministrator($email, $displayName, $password);

            return null;
        } catch (AccountRejected $rejected) {
            return $rejected->problem;
        }
    }
}
