<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Scheduler\PublicApi\ExpiringTable;
use Kcms\Core\Security\PublicApi\Permission;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Access\Domain\Extensions\GroupLock;
use Kcms\Features\Access\Domain\Extensions\NamedGroup;
use Kcms\Features\Access\Domain\Extensions\PermissionSource;
use Kcms\Features\Access\Domain\Internal\Assembly\AccessAssembly;
use Kcms\Features\Access\Domain\Model\AccountProblem;
use Kcms\Features\Access\Domain\Model\AccountRejected;
use Kcms\Features\Access\Domain\Model\CredentialsRejected;
use Kcms\Features\Access\Domain\Model\LoginDelayed;
use Kcms\Features\Access\Domain\Model\User;
use Psr\Log\LoggerInterface;

/**
 * Accounts, login, and sessions (ADR 027, ADR 030). App/Composition
 * resolves each request's principal through it before feature code runs.
 *
 * Login, logout, and the current session need no permission: they make
 * sense without a session and are protected by throttling. The first
 * administrator can be created only while no user exists.
 */
final class AccessFacade
{
    private ?AccessAssembly $assembly = null;

    /**
     * @param list<Permission>       $permissions              every registered permission: those of all features and plugins
     * @param list<Permission>       $alwaysGrantedPermissions those of them that every principal holds
     * @param list<PermissionSource> $permissionSources        the features that grant users further permissions and groups
     * @param list<GroupLock>        $groupLocks               the features that keep the permissions of some groups unchanged
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly array $permissions,
        private readonly array $alwaysGrantedPermissions,
        private readonly array $permissionSources = [],
        private readonly array $groupLocks = [],
    ) {}

    /**
     * The expiring tables of the feature, which App/Composition declares
     * to the scheduler's expiry job (ADR 033). It names tables, not data.
     *
     * @return list<ExpiringTable>
     */
    #[Unprotected]
    public static function expiringTables(): array
    {
        return AccessAssembly::expiringTables();
    }

    /**
     * The principal of a request with this session token, or the
     * anonymous principal with the always-granted permissions.
     */
    #[Unprotected]
    public function resolvePrincipal(#[\SensitiveParameter] ?string $sessionToken): Principal
    {
        return $this->assembly()->principals()->resolve($sessionToken);
    }

    /**
     * Logs a user in and starts a new session. The session the request
     * came with, if any, is ended first.
     *
     * @param null|string $clientAddress the connecting address (REMOTE_ADDR), for throttling
     *
     * @throws LoginThrottled while failed logins delay the next attempt
     * @throws LoginFailed    if the credentials do not belong to an active account
     */
    #[Unprotected]
    public function login(string $email, #[\SensitiveParameter] string $password, #[\SensitiveParameter] ?string $currentSessionToken, ?string $clientAddress): LoginResult
    {
        $assembly = $this->assembly();

        try {
            $user = $assembly->logins()->login($email, $password, $clientAddress);
        } catch (LoginDelayed $delayed) {
            throw new LoginThrottled($delayed->retryAfterSeconds);
        } catch (CredentialsRejected) {
            throw new LoginFailed('The e-mail address or the password is wrong.');
        }

        if (null !== $currentSessionToken) {
            $assembly->sessions()->end($currentSessionToken);
        }
        $token = $assembly->sessions()->start($user->id);

        return new LoginResult($token, $this->session($user, $assembly->principals()->forUser($user)));
    }

    /**
     * Ends the session of this token, if it exists.
     */
    #[Unprotected]
    public function logout(#[\SensitiveParameter] ?string $sessionToken): void
    {
        if (null !== $sessionToken) {
            $this->assembly()->sessions()->end($sessionToken);
        }
    }

    /**
     * The caller of this request: its user, if any, and its permissions.
     */
    #[Unprotected]
    public function currentSession(): CurrentSession
    {
        $principal = $this->security->principal();
        $user = null === $principal->user ? null : $this->assembly()->principals()->activeUser($principal->user->value);

        return null === $user ? new CurrentSession(null, $principal->permissionNames) : $this->session($user, $principal);
    }

    /**
     * Creates the first user, an administrator. The setup
     * flow calls it; it fails as soon as any user exists.
     *
     * @throws AdministratorRejected if users exist or the data is invalid
     */
    #[Unprotected]
    public function createFirstAdministrator(string $email, string $displayName, #[\SensitiveParameter] string $password): void
    {
        try {
            $user = $this->assembly()->accounts()->createFirstAdministrator($email, $displayName, $password);
        } catch (AccountRejected $rejected) {
            throw new AdministratorRejected(match ($rejected->problem) {
                AccountProblem::UsersExist, AccountProblem::LastAdministrator, AccountProblem::OwnAccount, AccountProblem::UnknownUser, AccountProblem::EmailTaken => AdministratorProblem::UsersExist,
                AccountProblem::InvalidEmail => AdministratorProblem::InvalidEmail,
                AccountProblem::InvalidDisplayName => AdministratorProblem::InvalidDisplayName,
                AccountProblem::PasswordTooShort => AdministratorProblem::PasswordTooShort,
                AccountProblem::PasswordTooLong => AdministratorProblem::PasswordTooLong,
            });
        }
        $this->logger->info('First administrator created', ['user' => $user->id]);
    }

    /**
     * Every account, ordered by display name, with its groups and
     * permissions. Those of a blocked account are what it would hold
     * unblocked.
     *
     * @return list<UserAccount>
     */
    public function users(): array
    {
        $this->security->require(AccessPermission::ManageUsers);
        $principals = $this->assembly()->principalFactory();
        $caller = $this->security->principal();
        $administers = $caller->holds(AccessPermission::AdministerUsers);

        return array_map(
            static function (User $user) use ($principals, $caller, $administers): UserAccount {
                $grants = $principals->grants($user);

                return new UserAccount(
                    $user->id,
                    $user->email,
                    $user->displayName,
                    null !== $user->adminAt,
                    null !== $user->blockedAt,
                    null !== $user->passwordHash,
                    array_map(static fn (NamedGroup $group): UserGroup => new UserGroup($group->reference, $group->displayName, $group->kind), $grants->groups),
                    $principals->principal($user, $grants)->permissionNames,
                    $administers && $user->id !== $caller->user?->value,
                );
            },
            $this->assembly()->accounts()->users(),
        );
    }

    /**
     * Every account with its name and e-mail address, ordered by display
     * name, blocked or not.
     *
     * @return list<AccountSummary>
     */
    public function accountSummaries(): array
    {
        $this->security->require(AccessPermission::ViewUsers);

        return array_map(
            static fn (User $user): AccountSummary => new AccountSummary($user->id, $user->displayName, $user->email),
            $this->assembly()->accounts()->users(),
        );
    }

    /**
     * Creates an account without a password, which cannot log in until a
     * password is set.
     *
     * @return string the ID of the new user
     *
     * @throws UserCreationRejected if the data is invalid or an account has the e-mail address
     */
    public function createUser(string $email, string $displayName): string
    {
        $this->security->require(AccessPermission::ManageUsers);

        try {
            $user = $this->assembly()->accounts()->createUser($email, $displayName);
        } catch (AccountRejected $rejected) {
            throw new UserCreationRejected(AccountProblem::EmailTaken === $rejected->problem ? UserCreationProblem::EmailTaken : UserCreationProblem::InvalidData, $rejected);
        }
        $this->logger->info('User created', ['user' => $user->id]);

        return $user->id;
    }

    /**
     * Makes the account an administrator, who holds every permission, or
     * takes that away. Nobody changes their own, so no administrator
     * locks themself out by mistake.
     *
     * @throws AccountChangeRejected if the user does not exist, is the caller, or is the last active administrator
     */
    public function setAdministrator(string $userId, bool $administrator): void
    {
        $this->security->require(AccessPermission::AdministerUsers);
        $own = $userId === $this->security->principal()->user?->value;
        $this->changeAccount(fn () => $this->assembly()->accounts()->setAdministrator($userId, $administrator, $own));
        $this->logger->info($administrator ? 'Administrator granted' : 'Administrator revoked', ['user' => $userId]);
    }

    /**
     * Blocks or unblocks the account. A blocked user is anonymous. Nobody
     * blocks their own account, so no administrator locks themself out.
     *
     * @throws AccountChangeRejected if the user does not exist, is the caller, or is the last active administrator
     */
    public function setBlocked(string $userId, bool $blocked): void
    {
        $this->security->require(AccessPermission::AdministerUsers);
        $own = $userId === $this->security->principal()->user?->value;
        $this->changeAccount(fn () => $this->assembly()->accounts()->setBlocked($userId, $blocked, $own));
        $this->logger->info($blocked ? 'User blocked' : 'User unblocked', ['user' => $userId]);
    }

    /**
     * The permissions the group grants its members, such as the holders
     * of a position in the current semester (ADR 036).
     */
    public function groupPermissions(string $groupReference): GroupPermissions
    {
        $this->security->require(AccessPermission::ManageGroupPermissions);

        return new GroupPermissions($groupReference, $this->assembly()->groupPermissions()->grantedTo([$groupReference]), $this->grantablePermissions());
    }

    /**
     * Replaces the permissions the group grants its members. Only
     * permissions of the catalog can be granted, so no group holds a
     * permission reserved for administrators.
     *
     * @param list<string> $permissionNames
     *
     * @throws GroupPermissionsRejected if the reference is malformed or a name is not in the catalog
     * @throws GroupPermissionsLocked   if a feature keeps the group's permissions unchanged
     */
    public function setGroupPermissions(string $groupReference, array $permissionNames): GroupPermissions
    {
        $this->security->require(AccessPermission::ManageGroupPermissions);
        foreach ($this->groupLocks as $lock) {
            if ($lock->isLocked($groupReference)) {
                throw new GroupPermissionsLocked("The permissions of {$groupReference} can no longer be changed.");
            }
        }

        try {
            $this->assembly()->groupPermissions()->replace($groupReference, $permissionNames);
        } catch (\InvalidArgumentException $invalid) {
            throw new GroupPermissionsRejected($invalid->getMessage(), 0, $invalid);
        }
        $this->logger->info('Group permissions changed', ['group' => $groupReference, 'permissions' => $permissionNames]);

        return $this->groupPermissions($groupReference);
    }

    /**
     * @param \Closure(): void $change
     *
     * @throws AccountChangeRejected
     */
    private function changeAccount(\Closure $change): void
    {
        try {
            $change();
        } catch (AccountRejected $rejected) {
            throw new AccountChangeRejected(match ($rejected->problem) {
                AccountProblem::UnknownUser => AccountChangeProblem::UnknownUser,
                AccountProblem::OwnAccount => AccountChangeProblem::OwnAccount,
                default => AccountChangeProblem::LastAdministrator,
            }, $rejected);
        }
    }

    private function session(User $user, Principal $principal): CurrentSession
    {
        return new CurrentSession(new SessionUser($user->displayName, $user->email), $principal->permissionNames);
    }

    private function assembly(): AccessAssembly
    {
        return $this->assembly ??= new AccessAssembly(
            $this->persistence,
            $this->clock,
            $this->logger,
            self::names($this->permissions),
            self::names($this->alwaysGrantedPermissions),
            $this->permissionSources,
            array_map(static fn (GrantablePermission $permission): string => $permission->name, $this->grantablePermissions()),
            $this->impliedPermissions(),
        );
    }

    /**
     * @return array<string, list<string>> the names each permission implies, by name
     */
    private function impliedPermissions(): array
    {
        $implied = [];
        foreach ($this->permissions as $permission) {
            $implied[$permission->permissionName()] ??= self::names($permission->implies());
        }

        return $implied;
    }

    /**
     * @return list<GrantablePermission>
     */
    private function grantablePermissions(): array
    {
        $alwaysGranted = self::names($this->alwaysGrantedPermissions);
        $isGrantable = static fn (Permission $permission): bool => !$permission->isAdminOnly() && !in_array($permission->permissionName(), $alwaysGranted, true);
        $catalog = [];
        foreach (array_filter($this->permissions, $isGrantable) as $permission) {
            $name = $permission->permissionName();
            $catalog[$name] ??= new GrantablePermission($name, $permission->label(), $permission->description(), explode('.', $name)[0], self::names(array_values(array_filter($permission->implies(), $isGrantable))));
        }

        return array_values($catalog);
    }

    /**
     * @param list<Permission> $permissions
     *
     * @return list<string>
     */
    private static function names(array $permissions): array
    {
        return array_values(array_unique(array_map(static fn (Permission $permission): string => $permission->permissionName(), $permissions)));
    }
}
