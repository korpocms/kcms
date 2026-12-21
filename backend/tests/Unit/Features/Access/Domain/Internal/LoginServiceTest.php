<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\LoginService;
use Kcms\Features\Access\Domain\Internal\LoginThrottle;
use Kcms\Features\Access\Domain\Internal\PasswordHasher;
use Kcms\Features\Access\Domain\Model\CredentialsRejected;
use Kcms\Features\Access\Domain\Model\LoginAttemptKind;
use Kcms\Features\Access\Domain\Model\LoginDelayed;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Access\Fakes\InMemoryLoginAttempts;
use Kcms\Tests\Unit\Features\Access\Fakes\InMemoryUsers;
use PHPUnit\Framework\TestCase;
use Psr\Log\AbstractLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class LoginServiceTest extends TestCase
{
    private const string PASSWORD = 'correct horse battery staple';

    private FrozenClock $clock;

    private InMemoryUsers $users;

    private InMemoryLoginAttempts $attempts;

    private LoginLog $log;

    private LoginService $logins;

    /** @var array<string, string> */
    private static array $hashes = [];

    protected function setUp(): void
    {
        $this->clock = new FrozenClock();
        $this->users = new InMemoryUsers();
        $this->attempts = new InMemoryLoginAttempts();
        $this->log = new LoginLog();
        $this->logins = new LoginService($this->users, $this->attempts, new PasswordHasher(), new LoginThrottle(), $this->clock, $this->log);
        $this->users->add(new User('u-1', 'anna@verein.example', 'Anna', self::hash(PASSWORD_ARGON2ID), false, $this->clock->now()), []);
    }

    public function testTheEmailAddressIsComparedCaseInsensitively(): void
    {
        self::assertSame('u-1', $this->logins->login(' Anna@Verein.EXAMPLE ', self::PASSWORD, '192.0.2.1')->id);
    }

    public function testWrongPasswordsUnknownAccountsAndBlockedAccountsFailAlike(): void
    {
        $this->users->add(new User('u-2', 'blocked@verein.example', 'Blocked', self::hash(PASSWORD_ARGON2ID), true, $this->clock->now()), []);
        $this->users->add(new User('u-3', 'new@verein.example', 'New', null, false, $this->clock->now()), []);

        foreach (['anna@verein.example' => 'wrong password!', 'nobody@verein.example' => self::PASSWORD, 'blocked@verein.example' => self::PASSWORD, 'new@verein.example' => self::PASSWORD] as $email => $password) {
            try {
                $this->logins->login($email, $password, '192.0.2.1');
                self::fail("{$email} logged in.");
            } catch (CredentialsRejected) {
                // Expected
            }
        }

        self::assertSame(4, $this->attempts->count(LoginAttemptKind::Account));
        self::assertSame(4, $this->attempts->count(LoginAttemptKind::ClientAddress));
    }

    public function testFailuresBeyondFiveDelayTheNextAttempt(): void
    {
        for ($i = 0; $i < 6; ++$i) {
            $this->expectRejected('anna@verein.example', 'wrong password!', '192.0.2.'.$i);
        }

        self::assertSame(2, $this->delayOf('anna@verein.example', self::PASSWORD, '198.51.100.1'));
        $this->clock->advance(2);
        self::assertSame('u-1', $this->logins->login('anna@verein.example', self::PASSWORD, '198.51.100.1')->id);
        self::assertSame(0, $this->attempts->count(LoginAttemptKind::Account));
    }

    public function testAClientAddressIsDelayedAcrossAccounts(): void
    {
        for ($i = 0; $i < 6; ++$i) {
            $this->expectRejected("user{$i}@verein.example", 'wrong password!', '192.0.2.1');
        }

        self::assertSame(2, $this->delayOf('anna@verein.example', self::PASSWORD, '192.0.2.1'));
        self::assertSame('u-1', $this->logins->login('anna@verein.example', self::PASSWORD, '192.0.2.2')->id);
    }

    public function testNoEmailAddressOrClientAddressIsLogged(): void
    {
        $this->expectRejected('anna@verein.example', 'wrong password!', '192.0.2.1');
        $this->logins->login('anna@verein.example', self::PASSWORD, '192.0.2.1');

        $logged = json_encode($this->log->records, JSON_THROW_ON_ERROR);
        self::assertStringNotContainsString('anna', $logged);
        self::assertStringNotContainsString('192.0.2.1', $logged);
    }

    public function testAnOutdatedHashIsReplacedOnLogin(): void
    {
        $this->users->changePasswordHash('u-1', self::hash(PASSWORD_BCRYPT));

        $this->logins->login('anna@verein.example', self::PASSWORD, '192.0.2.1');

        self::assertStringStartsWith('$argon2id$', $this->users->users['u-1']->passwordHash ?? '');
    }

    private function expectRejected(string $email, string $password, string $address): void
    {
        try {
            $this->logins->login($email, $password, $address);
            self::fail('The login succeeded.');
        } catch (CredentialsRejected) {
            // Expected
        }
    }

    private function delayOf(string $email, string $password, string $address): int
    {
        try {
            $this->logins->login($email, $password, $address);

            return 0;
        } catch (LoginDelayed $delayed) {
            return $delayed->retryAfterSeconds;
        }
    }

    private static function hash(string $algorithm): string
    {
        return self::$hashes[$algorithm] ??= new PasswordHasher($algorithm)->hash(self::PASSWORD);
    }
}

final class LoginLog extends AbstractLogger
{
    /** @var list<array{mixed, string, array<mixed>}> */
    public array $records = [];

    /**
     * @param array<mixed> $context
     */
    public function log(mixed $level, string|\Stringable $message, array $context = []): void
    {
        $this->records[] = [$level, (string) $message, $context];
    }
}
