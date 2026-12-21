<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Access\Domain\Model\AccountProblem;
use Kcms\Features\Access\Domain\Model\AccountRejected;
use Kcms\Features\Access\Domain\Model\BuiltinRole;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\RoleRepository;
use Kcms\Features\Access\Domain\Ports\UserRepository;

/**
 * Creates accounts. For now only the first administrator, which the setup
 * flow creates while the installation has no user (ADR 025).
 */
final readonly class AccountService
{
    private const int MAX_DISPLAY_NAME_LENGTH = 100;

    public function __construct(
        private UserRepository $users,
        private RoleRepository $roles,
        private PasswordPolicy $policy,
        private PasswordHasher $hasher,
        private Clock $clock,
    ) {}

    /**
     * @throws AccountRejected if users exist already or the data is invalid
     */
    public function createFirstAdministrator(string $email, string $displayName, #[\SensitiveParameter] string $password): User
    {
        if ($this->users->count() > 0) {
            throw new AccountRejected(AccountProblem::UsersExist);
        }
        $email = EmailAddress::normalize($email);
        if (!EmailAddress::isValid($email)) {
            throw new AccountRejected(AccountProblem::InvalidEmail);
        }
        $displayName = trim($displayName);
        if ('' === $displayName || mb_strlen($displayName, 'UTF-8') > self::MAX_DISPLAY_NAME_LENGTH) {
            throw new AccountRejected(AccountProblem::InvalidDisplayName);
        }
        $this->policy->check($password);
        $administrator = $this->roles->builtin(BuiltinRole::Administrator)
            ?? throw new \LogicException('The built-in Administrator role is missing; run the core migrations.');

        $user = new User(Uuid::generate(), $email, $displayName, $this->hasher->hash($password), false, $this->clock->now());
        $this->users->add($user, [$administrator->id]);

        return $user;
    }
}
