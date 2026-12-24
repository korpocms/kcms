<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Extensions\MemberLink;
use Kcms\Features\Access\Domain\Internal\AccountService;
use Kcms\Features\Access\Domain\Internal\CreateFirstAdministratorFailure;
use Kcms\Features\Access\Domain\Internal\CreateUserFailure;
use Kcms\Features\Access\Domain\Internal\DisplayNamesFailure;
use Kcms\Features\Access\Domain\Internal\LastAdministratorRule;
use Kcms\Features\Access\Domain\Internal\PasswordHasher;
use Kcms\Features\Access\Domain\Internal\PasswordPolicy;
use Kcms\Features\Access\Domain\Internal\SetAdministratorFailure;
use Kcms\Features\Access\Domain\Internal\SetBlockedFailure;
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
    private const string PASSWORD = 'correct horse battery staple';

    private InMemoryUsers $users;

    private AccountService $accounts;

    protected function setUp(): void
    {
        $this->users = new InMemoryUsers();
        $this->accounts = new AccountService($this->users, new PasswordPolicy(), new PasswordHasher(), new FrozenClock(), new LastAdministratorRule());
    }

    public function testTheFirstUserIsAnAdministrator(): void
    {
        $user = $this->firstAdministrator(' Anna@Verein.example ', ' Anna ');

        self::assertSame('anna@verein.example', $user->email);
        self::assertSame('Anna', $user->displayName);
        self::assertMatchesRegularExpression('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/', $user->id);
        self::assertNotNull($user->adminAt);
    }

    public function testOnlyTheFirstUserCanBeCreatedThisWay(): void
    {
        $this->firstAdministrator('anna@verein.example', 'Anna');

        self::assertSame(CreateFirstAdministratorFailure::UsersExist, $this->accounts->createFirstAdministrator('ben@verein.example', 'Ben', self::PASSWORD));
    }

    public function testInvalidDataIsRejected(): void
    {
        self::assertSame(CreateFirstAdministratorFailure::InvalidEmail, $this->accounts->createFirstAdministrator('anna', 'Anna', self::PASSWORD));
        self::assertSame(CreateFirstAdministratorFailure::InvalidDisplayName, $this->accounts->createFirstAdministrator('anna@verein.example', ' ', self::PASSWORD));
        self::assertSame(CreateFirstAdministratorFailure::PasswordTooShort, $this->accounts->createFirstAdministrator('anna@verein.example', 'Anna', 'too short'));
        self::assertSame([], $this->users->users);
    }

    public function testAnUnreachableDatabaseFailsTheFirstAdministrator(): void
    {
        $this->users->unavailable = true;

        self::assertSame(CreateFirstAdministratorFailure::DatabaseFailed, $this->accounts->createFirstAdministrator('anna@verein.example', 'Anna', self::PASSWORD));
    }

    public function testAUserNeedsAnUnusedEmailAddress(): void
    {
        $this->firstAdministrator('anna@verein.example', 'Anna');

        self::assertSame(CreateUserFailure::EmailTaken, $this->accounts->createUser('ANNA@verein.example', 'Anna B'));
        self::assertSame(CreateUserFailure::InvalidEmail, $this->accounts->createUser('ben', 'Ben'));
        self::assertInstanceOf(User::class, $this->accounts->createUser('ben@verein.example', 'Ben'));
    }

    public function testTheLastActiveAdministratorStaysAnAdministrator(): void
    {
        $anna = $this->firstAdministrator('anna@verein.example', 'Anna');

        self::assertSame(SetAdministratorFailure::LastAdministrator, $this->accounts->setAdministrator($anna->id, false, false));
        self::assertSame(SetBlockedFailure::LastAdministrator, $this->accounts->setBlocked($anna->id, true, false));
        self::assertSame(SetBlockedFailure::UnknownUser, $this->accounts->setBlocked('nobody', true, false));
        self::assertSame(SetAdministratorFailure::UnknownUser, $this->accounts->setAdministrator('nobody', true, false));
    }

    public function testAdministrationAndBlocksChangeWhileAnotherAdministratorRemains(): void
    {
        $anna = $this->firstAdministrator('anna@verein.example', 'Anna');
        self::assertNull($this->users->add(new User('u-ben', 'ben@verein.example', 'Ben', null, null, null, new \DateTimeImmutable())));

        self::assertNull($this->accounts->setAdministrator('u-ben', true, false));
        self::assertNull($this->accounts->setBlocked($anna->id, true, false));
        self::assertNull($this->accounts->setAdministrator($anna->id, false, false));

        self::assertNotNull($this->users->users['u-ben']->adminAt);
        self::assertNotNull($this->users->users[$anna->id]->blockedAt);
        self::assertNull($this->users->users[$anna->id]->adminAt);
    }

    public function testOnlyAdministratorsUseTheCmsWithoutAMember(): void
    {
        $linked = ['u-ben'];
        $accounts = new AccountService($this->users, new PasswordPolicy(), new PasswordHasher(), new FrozenClock(), new LastAdministratorRule(), new class($linked) implements MemberLink {
            /** @param list<string> $linked */
            public function __construct(private array $linked) {}

            public function hasMember(string $userId): bool
            {
                return in_array($userId, $this->linked, true);
            }
        });
        $this->firstAdministrator('anna@verein.example', 'Anna');
        $now = new \DateTimeImmutable();
        self::assertNull($this->users->add(new User('u-ben', 'ben@verein.example', 'Ben', null, null, $now, $now)));
        self::assertNull($this->users->add(new User('u-carl', 'carl@verein.example', 'Carl', null, null, $now, $now)));
        self::assertNull($this->users->add(new User('u-dora', 'dora@verein.example', 'Dora', null, $now, null, $now)));

        self::assertSame(SetAdministratorFailure::NoMember, $accounts->setAdministrator('u-carl', false, false));
        self::assertSame(SetBlockedFailure::NoMember, $accounts->setBlocked('u-dora', false, false));
        self::assertNull($accounts->setAdministrator('u-ben', false, false));
        self::assertNull($accounts->setBlocked('u-carl', true, false));
        self::assertNull($accounts->setAdministrator('u-carl', false, false));

        self::assertNotNull($this->users->users['u-dora']->blockedAt);
        self::assertNull($this->users->users['u-carl']->adminAt);
    }

    public function testNobodyChangesTheirOwnAccount(): void
    {
        $anna = $this->firstAdministrator('anna@verein.example', 'Anna');
        self::assertNull($this->users->add(new User('u-ben', 'ben@verein.example', 'Ben', null, null, new \DateTimeImmutable(), new \DateTimeImmutable())));

        self::assertSame(SetAdministratorFailure::OwnAccount, $this->accounts->setAdministrator($anna->id, false, true));
        self::assertSame(SetBlockedFailure::OwnAccount, $this->accounts->setBlocked($anna->id, true, true));
        self::assertNotNull($this->users->users[$anna->id]->adminAt);
        self::assertNull($this->users->users[$anna->id]->blockedAt);
    }

    public function testAnUnreachableDatabaseFailsAccountChanges(): void
    {
        $anna = $this->firstAdministrator('anna@verein.example', 'Anna');
        $this->users->unavailable = true;

        self::assertSame(SetAdministratorFailure::DatabaseFailed, $this->accounts->setAdministrator($anna->id, false, false));
        self::assertSame(SetBlockedFailure::DatabaseFailed, $this->accounts->setBlocked($anna->id, true, false));
    }

    public function testDisplayNamesAreFoundByUserId(): void
    {
        $anna = $this->firstAdministrator('anna@verein.example', 'Anna Alt');
        $ben = $this->accounts->createUser('ben@verein.example', 'Ben Berg');
        self::assertInstanceOf(User::class, $ben);

        self::assertEqualsCanonicalizing([$anna->id => 'Anna Alt', $ben->id => 'Ben Berg'], $this->accounts->displayNames([$ben->id, $anna->id, $ben->id]));
        self::assertSame([], $this->accounts->displayNames([]));
    }

    public function testIdsWithoutAnAccountAreLeftOut(): void
    {
        $anna = $this->firstAdministrator('anna@verein.example', 'Anna Alt');

        self::assertSame([$anna->id => 'Anna Alt'], $this->accounts->displayNames([$anna->id, 'b41e0000-0000-4000-8000-000000009a07']));
    }

    public function testAnUnreachableDatabaseFailsTheDisplayNames(): void
    {
        $anna = $this->firstAdministrator('anna@verein.example', 'Anna Alt');
        $this->users->unavailable = true;

        self::assertSame(DisplayNamesFailure::DatabaseFailed, $this->accounts->displayNames([$anna->id]));
    }

    private function firstAdministrator(string $email, string $displayName): User
    {
        $user = $this->accounts->createFirstAdministrator($email, $displayName, self::PASSWORD);
        self::assertInstanceOf(User::class, $user);

        return $user;
    }
}
