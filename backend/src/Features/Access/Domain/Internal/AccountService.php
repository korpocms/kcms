<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Access\Domain\Extensions\HasMemberFailure;
use Kcms\Features\Access\Domain\Extensions\MemberLink;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\AddUserFailure;
use Kcms\Features\Access\Domain\Ports\AdministratorsFailure;
use Kcms\Features\Access\Domain\Ports\AllUsersFailure;
use Kcms\Features\Access\Domain\Ports\ChangeAdminAtFailure;
use Kcms\Features\Access\Domain\Ports\ChangeBlockedAtFailure;
use Kcms\Features\Access\Domain\Ports\CountUsersFailure;
use Kcms\Features\Access\Domain\Ports\FindUserByEmailFailure;
use Kcms\Features\Access\Domain\Ports\FindUserByIdFailure;
use Kcms\Features\Access\Domain\Ports\FindUsersByIdsFailure;
use Kcms\Features\Access\Domain\Ports\UserRepository;
use Kcms\Features\Access\Domain\Ports\UsersByIdsFailure;

/**
 * Creates and administers accounts: the first administrator, which the
 * setup flow creates while the installation has no user (ADR 025), and
 * the administrator flag and the block of every account (ADR 030).
 */
final readonly class AccountService
{
    public function __construct(
        private UserRepository $users,
        private PasswordPolicy $policy,
        private PasswordHasher $hasher,
        private Clock $clock,
        private LastAdministratorRule $lastAdministrator,
        private ?MemberLink $memberLink = null,
    ) {}

    #[\NoDiscard]
    public function createFirstAdministrator(string $email, string $displayName, #[\SensitiveParameter] string $password): CreateFirstAdministratorFailure|User
    {
        $count = $this->users->count();
        if ($count instanceof CountUsersFailure) {
            return CreateFirstAdministratorFailure::DatabaseFailed;
        }
        if ($count > 0) {
            return CreateFirstAdministratorFailure::UsersExist;
        }
        $identity = AccountIdentity::parse($email, $displayName);
        if ($identity instanceof ParseAccountIdentityFailure) {
            return match ($identity) {
                ParseAccountIdentityFailure::InvalidEmail => CreateFirstAdministratorFailure::InvalidEmail,
                ParseAccountIdentityFailure::InvalidDisplayName => CreateFirstAdministratorFailure::InvalidDisplayName,
            };
        }
        $rejected = $this->policy->check($password);
        if (null !== $rejected) {
            return match ($rejected) {
                CheckPasswordFailure::TooShort => CreateFirstAdministratorFailure::PasswordTooShort,
                CheckPasswordFailure::TooLong => CreateFirstAdministratorFailure::PasswordTooLong,
            };
        }
        $id = Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return CreateFirstAdministratorFailure::RandomnessFailed;
        }

        $now = $this->clock->now();
        $user = new User($id, $identity->email, $identity->displayName, $this->hasher->hash($password), null, $now, $now);
        if ($this->users->add($user) instanceof AddUserFailure) {
            return CreateFirstAdministratorFailure::DatabaseFailed;
        }

        return $user;
    }

    /**
     * Creates an account without a password, which cannot log in until a
     * password is set.
     */
    #[\NoDiscard]
    public function createUser(string $email, string $displayName): CreateUserFailure|User
    {
        $identity = AccountIdentity::parse($email, $displayName);
        if ($identity instanceof ParseAccountIdentityFailure) {
            return match ($identity) {
                ParseAccountIdentityFailure::InvalidEmail => CreateUserFailure::InvalidEmail,
                ParseAccountIdentityFailure::InvalidDisplayName => CreateUserFailure::InvalidDisplayName,
            };
        }
        $existing = $this->users->findByEmail($identity->email);
        if ($existing instanceof User) {
            return CreateUserFailure::EmailTaken;
        }
        if (FindUserByEmailFailure::DatabaseFailed === $existing) {
            return CreateUserFailure::DatabaseFailed;
        }
        $id = Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return CreateUserFailure::RandomnessFailed;
        }

        $user = new User($id, $identity->email, $identity->displayName, null, null, null, $this->clock->now());
        if ($this->users->add($user) instanceof AddUserFailure) {
            return CreateUserFailure::DatabaseFailed;
        }

        return $user;
    }

    #[\NoDiscard]
    public function user(string $userId): User|UserFailure
    {
        $user = $this->users->findById($userId);
        if ($user instanceof FindUserByIdFailure) {
            return match ($user) {
                FindUserByIdFailure::NotFound => UserFailure::UnknownUser,
                FindUserByIdFailure::DatabaseFailed => UserFailure::DatabaseFailed,
            };
        }

        return $user;
    }

    /**
     * The display names of the accounts with these IDs. IDs without an
     * account, such as those of deleted accounts, are left out.
     *
     * @param list<string> $ids
     *
     * @return array<string, string>|DisplayNamesFailure the names by user ID
     */
    #[\NoDiscard]
    public function displayNames(array $ids): array|DisplayNamesFailure
    {
        $users = $this->users->findByIds(array_values(array_unique($ids)));
        if ($users instanceof FindUsersByIdsFailure) {
            return DisplayNamesFailure::DatabaseFailed;
        }
        $names = [];
        foreach ($users as $user) {
            $names[$user->id] = $user->displayName;
        }

        return $names;
    }

    /**
     * @return list<User>|UsersFailure
     */
    #[\NoDiscard]
    public function users(): array|UsersFailure
    {
        $users = $this->users->all();

        return $users instanceof AllUsersFailure ? UsersFailure::DatabaseFailed : $users;
    }

    /**
     * The login addresses of the accounts, blocked or not, by account ID;
     * unknown IDs are left out.
     *
     * @param list<string> $userIds
     *
     * @return array<string, string>|LoginAddressesFailure
     */
    #[\NoDiscard]
    public function loginAddresses(array $userIds): array|LoginAddressesFailure
    {
        if ([] === $userIds) {
            return [];
        }
        $users = $this->users->byIds(array_values(array_unique($userIds)));
        if ($users instanceof UsersByIdsFailure) {
            return LoginAddressesFailure::DatabaseFailed;
        }
        $addresses = [];
        foreach ($users as $user) {
            $addresses[$user->id] = $user->email;
        }

        return $addresses;
    }

    /**
     * Makes the account an administrator or takes that away. Setting it
     * again keeps the original time. Nobody changes their own. An active
     * account without a member stays an administrator (PRD 005).
     *
     * @param bool $own whether the account is the caller's
     */
    #[\NoDiscard]
    public function setAdministrator(string $userId, bool $administrator, bool $own): ?SetAdministratorFailure
    {
        $user = $this->users->findById($userId);
        if ($user instanceof FindUserByIdFailure) {
            return match ($user) {
                FindUserByIdFailure::NotFound => SetAdministratorFailure::UnknownUser,
                FindUserByIdFailure::DatabaseFailed => SetAdministratorFailure::DatabaseFailed,
            };
        }
        if ($own) {
            return SetAdministratorFailure::OwnAccount;
        }
        if ($administrator === (null !== $user->adminAt)) {
            return null;
        }
        if (!$administrator) {
            $administrators = $this->users->administrators();
            if ($administrators instanceof AdministratorsFailure) {
                return SetAdministratorFailure::DatabaseFailed;
            }
            if (!$this->lastAdministrator->allowsLosingAdministration($userId, $administrators)) {
                return SetAdministratorFailure::LastAdministrator;
            }
            if (null === $user->blockedAt) {
                $hasMember = $this->hasMember($userId);
                if ($hasMember instanceof HasMemberFailure) {
                    return SetAdministratorFailure::DatabaseFailed;
                }
                if (!$hasMember) {
                    return SetAdministratorFailure::NoMember;
                }
            }
        }

        return $this->users->changeAdminAt($userId, $administrator ? $this->clock->now() : null) instanceof ChangeAdminAtFailure
            ? SetAdministratorFailure::DatabaseFailed
            : null;
    }

    /**
     * Blocks or unblocks the account. A blocked account is anonymous from
     * its next request on (ADR 030). Nobody changes their own. An account
     * without a member is unblocked only as an administrator (PRD 005).
     *
     * @param bool $own whether the account is the caller's
     */
    #[\NoDiscard]
    public function setBlocked(string $userId, bool $blocked, bool $own): ?SetBlockedFailure
    {
        $user = $this->users->findById($userId);
        if ($user instanceof FindUserByIdFailure) {
            return match ($user) {
                FindUserByIdFailure::NotFound => SetBlockedFailure::UnknownUser,
                FindUserByIdFailure::DatabaseFailed => SetBlockedFailure::DatabaseFailed,
            };
        }
        if ($own) {
            return SetBlockedFailure::OwnAccount;
        }
        if ($blocked === (null !== $user->blockedAt)) {
            return null;
        }
        if ($blocked && null !== $user->adminAt) {
            $administrators = $this->users->administrators();
            if ($administrators instanceof AdministratorsFailure) {
                return SetBlockedFailure::DatabaseFailed;
            }
            if (!$this->lastAdministrator->allowsLosingAdministration($userId, $administrators)) {
                return SetBlockedFailure::LastAdministrator;
            }
        }
        if (!$blocked && null === $user->adminAt) {
            $hasMember = $this->hasMember($userId);
            if ($hasMember instanceof HasMemberFailure) {
                return SetBlockedFailure::DatabaseFailed;
            }
            if (!$hasMember) {
                return SetBlockedFailure::NoMember;
            }
        }

        return $this->users->changeBlockedAt($userId, $blocked ? $this->clock->now() : null) instanceof ChangeBlockedAtFailure
            ? SetBlockedFailure::DatabaseFailed
            : null;
    }

    /**
     * Whether a member is linked to the account. Without a feature that
     * links them, no account has one.
     */
    #[\NoDiscard]
    private function hasMember(string $userId): bool|HasMemberFailure
    {
        return $this->memberLink?->hasMember($userId) ?? false;
    }
}
