<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Access\Domain\Model\AccountProblem;
use Kcms\Features\Access\Domain\Model\AccountRejected;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\UserRepository;

/**
 * Creates and administers accounts: the first administrator, which the
 * setup flow creates while the installation has no user (ADR 025), and
 * the administrator flag and the block of every account (ADR 030).
 */
final readonly class AccountService
{
    private const int MAX_DISPLAY_NAME_LENGTH = 100;

    public function __construct(
        private UserRepository $users,
        private PasswordPolicy $policy,
        private PasswordHasher $hasher,
        private Clock $clock,
        private LastAdministratorRule $lastAdministrator,
    ) {}

    /**
     * @throws AccountRejected if users exist already or the data is invalid
     */
    public function createFirstAdministrator(string $email, string $displayName, #[\SensitiveParameter] string $password): User
    {
        if ($this->users->count() > 0) {
            throw new AccountRejected(AccountProblem::UsersExist);
        }
        [$email, $displayName] = self::checkedIdentity($email, $displayName);
        $this->policy->check($password);

        $now = $this->clock->now();
        $user = new User(Uuid::generate(), $email, $displayName, $this->hasher->hash($password), null, $now, $now);
        $this->users->add($user);

        return $user;
    }

    /**
     * Creates an account without a password, which cannot log in until a
     * password is set.
     *
     * @throws AccountRejected if the data is invalid or an account has the e-mail address
     */
    public function createUser(string $email, string $displayName): User
    {
        [$email, $displayName] = self::checkedIdentity($email, $displayName);
        if (null !== $this->users->byEmail($email)) {
            throw new AccountRejected(AccountProblem::EmailTaken);
        }

        $user = new User(Uuid::generate(), $email, $displayName, null, null, null, $this->clock->now());
        $this->users->add($user);

        return $user;
    }

    /**
     * @return list<User>
     */
    public function users(): array
    {
        return $this->users->all();
    }

    /**
     * Makes the account an administrator or takes that away. Setting it
     * again keeps the original time. Nobody changes their own.
     *
     * @param bool $own whether the account is the caller's
     *
     * @throws AccountRejected if the user does not exist, is the caller, or is the last active administrator
     */
    public function setAdministrator(string $userId, bool $administrator, bool $own): void
    {
        $user = $this->user($userId);
        if ($own) {
            throw new AccountRejected(AccountProblem::OwnAccount);
        }
        if ($administrator === (null !== $user->adminAt)) {
            return;
        }
        if (!$administrator) {
            $this->lastAdministrator->assertMayLoseAdministration($userId, $this->users->administrators());
        }
        $this->users->changeAdminAt($userId, $administrator ? $this->clock->now() : null);
    }

    /**
     * Blocks or unblocks the account. A blocked account is anonymous from
     * its next request on (ADR 030). Nobody changes their own.
     *
     * @param bool $own whether the account is the caller's
     *
     * @throws AccountRejected if the user does not exist, is the caller, or is the last active administrator
     */
    public function setBlocked(string $userId, bool $blocked, bool $own): void
    {
        $user = $this->user($userId);
        if ($own) {
            throw new AccountRejected(AccountProblem::OwnAccount);
        }
        if ($blocked === (null !== $user->blockedAt)) {
            return;
        }
        if ($blocked && null !== $user->adminAt) {
            $this->lastAdministrator->assertMayLoseAdministration($userId, $this->users->administrators());
        }
        $this->users->changeBlockedAt($userId, $blocked ? $this->clock->now() : null);
    }

    /**
     * @return array{string, string} the normalized e-mail address and the trimmed display name
     *
     * @throws AccountRejected if either is invalid
     */
    private static function checkedIdentity(string $email, string $displayName): array
    {
        $email = EmailAddress::normalize($email);
        if (!EmailAddress::isValid($email)) {
            throw new AccountRejected(AccountProblem::InvalidEmail);
        }
        $displayName = trim($displayName);
        if ('' === $displayName || mb_strlen($displayName, 'UTF-8') > self::MAX_DISPLAY_NAME_LENGTH) {
            throw new AccountRejected(AccountProblem::InvalidDisplayName);
        }

        return [$email, $displayName];
    }

    private function user(string $userId): User
    {
        return $this->users->byId($userId) ?? throw new AccountRejected(AccountProblem::UnknownUser);
    }
}
