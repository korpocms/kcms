<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\AccountService;
use Kcms\Features\Access\Domain\Internal\LastAdministratorRule;
use Kcms\Features\Access\Domain\Internal\PasswordHasher;
use Kcms\Features\Access\Domain\Internal\PasswordPolicy;
use Kcms\Features\Access\Domain\Model\AccountProblem;
use Kcms\Features\Access\Domain\Model\AccountRejected;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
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
        $this->accounts = new AccountService($this->users, new PasswordPolicy(), new PasswordHasher(), new FrozenClock(), new LastAdministratorRule());
    }

    public function testTheFirstUserIsAnAdministrator(): void
    {
        $user = $this->accounts->createFirstAdministrator(' Anna@Verein.example ', ' Anna ', 'correct horse battery staple');

        self::assertSame('anna@verein.example', $user->email);
        self::assertSame('Anna', $user->displayName);
        self::assertMatchesRegularExpression('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/', $user->id);
        self::assertNotNull($user->adminAt);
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

    public function testTheLastActiveAdministratorStaysAnAdministrator(): void
    {
        $anna = $this->accounts->createFirstAdministrator('anna@verein.example', 'Anna', 'correct horse battery staple');

        self::assertSame(AccountProblem::LastAdministrator, $this->changeProblem(fn () => $this->accounts->setAdministrator($anna->id, false, false)));
        self::assertSame(AccountProblem::LastAdministrator, $this->changeProblem(fn () => $this->accounts->setBlocked($anna->id, true, false)));
        self::assertSame(AccountProblem::UnknownUser, $this->changeProblem(fn () => $this->accounts->setBlocked('nobody', true, false)));
    }

    public function testAdministrationAndBlocksChangeWhileAnotherAdministratorRemains(): void
    {
        $anna = $this->accounts->createFirstAdministrator('anna@verein.example', 'Anna', 'correct horse battery staple');
        $this->users->add(new User('u-ben', 'ben@verein.example', 'Ben', null, null, null, new \DateTimeImmutable()));

        $this->accounts->setAdministrator('u-ben', true, false);
        $this->accounts->setBlocked($anna->id, true, false);
        $this->accounts->setAdministrator($anna->id, false, false);

        self::assertNotNull($this->users->users['u-ben']->adminAt);
        self::assertNotNull($this->users->users[$anna->id]->blockedAt);
        self::assertNull($this->users->users[$anna->id]->adminAt);
    }

    public function testNobodyChangesTheirOwnAccount(): void
    {
        $anna = $this->accounts->createFirstAdministrator('anna@verein.example', 'Anna', 'correct horse battery staple');
        $this->users->add(new User('u-ben', 'ben@verein.example', 'Ben', null, null, new \DateTimeImmutable(), new \DateTimeImmutable()));

        self::assertSame(AccountProblem::OwnAccount, $this->changeProblem(fn () => $this->accounts->setAdministrator($anna->id, false, true)));
        self::assertSame(AccountProblem::OwnAccount, $this->changeProblem(fn () => $this->accounts->setBlocked($anna->id, true, true)));
        self::assertNotNull($this->users->users[$anna->id]->adminAt);
        self::assertNull($this->users->users[$anna->id]->blockedAt);
    }

    /**
     * @param \Closure(): void $change
     */
    private function changeProblem(\Closure $change): ?AccountProblem
    {
        try {
            $change();

            return null;
        } catch (AccountRejected $rejected) {
            return $rejected->problem;
        }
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
