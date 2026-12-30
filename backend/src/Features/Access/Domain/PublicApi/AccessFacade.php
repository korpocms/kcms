<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Core\Scheduler\PublicApi\ExpiringTable;
use Kcms\Core\Security\PublicApi\Permission;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Access\Domain\Extensions\GroupLock;
use Kcms\Features\Access\Domain\Extensions\IsLockedFailure;
use Kcms\Features\Access\Domain\Extensions\MemberLink;
use Kcms\Features\Access\Domain\Extensions\NamedGroup;
use Kcms\Features\Access\Domain\Extensions\ParallelRequestLimit;
use Kcms\Features\Access\Domain\Extensions\PermissionSource;
use Kcms\Features\Access\Domain\Internal\AccountPrincipalFailure as ResolveAccountPrincipalFailure;
use Kcms\Features\Access\Domain\Internal\ActiveDevicesFailure;
use Kcms\Features\Access\Domain\Internal\ActiveUserFailure;
use Kcms\Features\Access\Domain\Internal\Assembly\AccessAssembly;
use Kcms\Features\Access\Domain\Internal\CheckMailAvailabilityFailure;
use Kcms\Features\Access\Domain\Internal\CreateDeviceFailure as AddDeviceFailure;
use Kcms\Features\Access\Domain\Internal\CreateFirstAdministratorFailure as CreateFirstAccountFailure;
use Kcms\Features\Access\Domain\Internal\CreateUserFailure as CreateAccountFailure;
use Kcms\Features\Access\Domain\Internal\DisplayNamesFailure as AccountDisplayNamesFailure;
use Kcms\Features\Access\Domain\Internal\EndSessionFailure;
use Kcms\Features\Access\Domain\Internal\FindLinkFailure;
use Kcms\Features\Access\Domain\Internal\GrantedToFailure;
use Kcms\Features\Access\Domain\Internal\GrantsFailure;
use Kcms\Features\Access\Domain\Internal\IssueLinkFailure;
use Kcms\Features\Access\Domain\Internal\LinkLifetime;
use Kcms\Features\Access\Domain\Internal\LoginAddressesFailure as AccountLoginAddressesFailure;
use Kcms\Features\Access\Domain\Internal\LoginDelayed;
use Kcms\Features\Access\Domain\Internal\LoginFailure as CheckLoginFailure;
use Kcms\Features\Access\Domain\Internal\LoginRefused;
use Kcms\Features\Access\Domain\Internal\MailLinkFailure;
use Kcms\Features\Access\Domain\Internal\PrincipalFailure;
use Kcms\Features\Access\Domain\Internal\ReplaceGroupPermissionsRefused;
use Kcms\Features\Access\Domain\Internal\RequestResetFailure;
use Kcms\Features\Access\Domain\Internal\RequestResetRefused;
use Kcms\Features\Access\Domain\Internal\ResetDelayed;
use Kcms\Features\Access\Domain\Internal\ResolveDeviceFailure;
use Kcms\Features\Access\Domain\Internal\ResolvePrincipalFailure as ResolveRequestPrincipalFailure;
use Kcms\Features\Access\Domain\Internal\RevokeDeviceFailure as EndDeviceFailure;
use Kcms\Features\Access\Domain\Internal\SetAdministratorFailure as ChangeAdministratorFailure;
use Kcms\Features\Access\Domain\Internal\SetBlockedFailure as ChangeBlockFailure;
use Kcms\Features\Access\Domain\Internal\StartSessionFailure;
use Kcms\Features\Access\Domain\Internal\UngrantablePermissions;
use Kcms\Features\Access\Domain\Internal\UseLinkFailure;
use Kcms\Features\Access\Domain\Internal\UserFailure;
use Kcms\Features\Access\Domain\Internal\UserPrincipalFailure;
use Kcms\Features\Access\Domain\Internal\UsersFailure as AccountUsersFailure;
use Kcms\Features\Access\Domain\Model\Device;
use Kcms\Features\Access\Domain\Model\PasswordLinkKind;
use Kcms\Features\Access\Domain\Model\User;
use Psr\Log\LoggerInterface;

/**
 * Accounts, login, and sessions (ADR 027, ADR 030). App/Composition
 * resolves each request's principal through it before feature code runs.
 *
 * Password links and invitations are mailed through core Mail (ADR 031).
 *
 * Login, logout, the current session, and asking for a reset link need
 * no permission: they make sense without a session and are protected by
 * throttling. Checking and using a password link need none either: the
 * random token is the proof.
 * The devices of an account need only its login: whoever calls sees and
 * changes nothing but their own. The password of a device is the proof
 * for its principal (ADR 046).
 * The first administrator can be created only while no user exists.
 */
final class AccessFacade
{
    /** The parallel requests of visitors, who do not learn the size of the host (ADR 051). */
    private const int VISITOR_PARALLEL_REQUESTS = 2;

    private ?AccessAssembly $assembly = null;

    /**
     * @param InstallationConfiguration $configuration            the installation's origins, which password links lead to
     * @param Mailer                    $mailer                   sends password links and the notices about them
     * @param list<Permission>          $permissions              every registered permission: those of all features
     * @param list<Permission>          $alwaysGrantedPermissions those of them that every principal holds
     * @param ParallelRequestLimit      $parallelRequestLimit     how many requests the app of a signed-in user may run at once
     * @param list<PermissionSource>    $permissionSources        the features that grant users further permissions and groups
     * @param list<GroupLock>           $groupLocks               the features that keep the permissions of some groups unchanged
     * @param ?MemberLink               $memberLink               the feature that links accounts to members; without it no account has one
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly InstallationConfiguration $configuration,
        private readonly Mailer $mailer,
        private readonly array $permissions,
        private readonly array $alwaysGrantedPermissions,
        private readonly ParallelRequestLimit $parallelRequestLimit,
        private readonly array $permissionSources = [],
        private readonly array $groupLocks = [],
        private readonly ?MemberLink $memberLink = null,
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
    #[\NoDiscard]
    public function resolvePrincipal(#[\SensitiveParameter] ?string $sessionToken): Principal|ResolvePrincipalFailure
    {
        $principal = $this->assembly()->principals()->resolve($sessionToken);

        if ($principal instanceof ResolveRequestPrincipalFailure) {
            return match ($principal) {
                ResolveRequestPrincipalFailure::CorruptUserId => ResolvePrincipalFailure::CorruptUserId,
                ResolveRequestPrincipalFailure::DatabaseFailed => ResolvePrincipalFailure::DatabaseFailed,
            };
        }

        return $principal;
    }

    /**
     * The principal of the account without a session, for requests that
     * an account authorizes by other means, such as its personal calendar
     * feed (ADR 038). A blocked or deleted account gets the anonymous
     * principal with the always-granted permissions.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function accountPrincipal(string $userId): AccountPrincipalFailure|Principal
    {
        $principal = $this->assembly()->principals()->accountPrincipal($userId);

        if ($principal instanceof ResolveAccountPrincipalFailure) {
            return match ($principal) {
                ResolveAccountPrincipalFailure::CorruptUserId => AccountPrincipalFailure::CorruptUserId,
                ResolveAccountPrincipalFailure::DatabaseFailed => AccountPrincipalFailure::DatabaseFailed,
            };
        }

        return $principal;
    }

    /**
     * The principal of the account that a device password belongs to, for
     * requests of contacts and calendar apps (ADR 046). The password itself is the
     * authorization; it is random enough that no throttle is needed. A
     * revoked device gets the anonymous principal for 90 days, as a
     * blocked account does, so its app learns that the access has ended;
     * after that its password is unknown.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function devicePrincipal(#[\SensitiveParameter] string $password): DevicePrincipalFailure|Principal
    {
        $device = $this->assembly()->devices()->resolve($password);
        if ($device instanceof ResolveDeviceFailure) {
            return match ($device) {
                ResolveDeviceFailure::UnknownDevice => DevicePrincipalFailure::UnknownDevice,
                ResolveDeviceFailure::DatabaseFailed => DevicePrincipalFailure::DatabaseFailed,
            };
        }
        if (null !== $device->revokedAt) {
            return $this->assembly()->principalFactory()->visitor();
        }
        $principal = $this->assembly()->principals()->accountPrincipal($device->userId);
        if ($principal instanceof ResolveAccountPrincipalFailure) {
            return match ($principal) {
                ResolveAccountPrincipalFailure::CorruptUserId => DevicePrincipalFailure::CorruptUserId,
                ResolveAccountPrincipalFailure::DatabaseFailed => DevicePrincipalFailure::DatabaseFailed,
            };
        }

        return $principal;
    }

    /**
     * The caller's devices that sync contacts (ADR 046), newest first,
     * without revoked ones. It needs a login and no permission: everyone
     * sees and revokes their own devices, also after losing the right to
     * sync.
     *
     * @return DevicesFailure|list<DeviceView>
     */
    #[Unprotected]
    #[\NoDiscard]
    public function devices(): array|DevicesFailure
    {
        $user = $this->security->principal()->user;
        if (null === $user) {
            return DevicesFailure::NotLoggedIn;
        }
        $devices = $this->assembly()->devices()->activeDevices($user->value);

        return $devices instanceof ActiveDevicesFailure ? DevicesFailure::DatabaseFailed : array_map(self::deviceView(...), $devices);
    }

    /**
     * Adds a device to the caller's account, at most 10, and returns its
     * password, which is never available again. It needs a login and no
     * permission: a device gets no more than its account may see.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function createDevice(string $name): CreatedDevice|CreateDeviceFailure
    {
        $reference = $this->security->principal()->user;
        if (null === $reference) {
            return CreateDeviceFailure::NotLoggedIn;
        }
        $user = $this->assembly()->accounts()->user($reference->value);
        if ($user instanceof UserFailure) {
            return match ($user) {
                UserFailure::UnknownUser => CreateDeviceFailure::NotLoggedIn,
                UserFailure::DatabaseFailed => CreateDeviceFailure::DatabaseFailed,
            };
        }
        $created = $this->assembly()->devices()->create($user->id, $name);
        if ($created instanceof AddDeviceFailure) {
            return match ($created) {
                AddDeviceFailure::InvalidName => CreateDeviceFailure::InvalidName,
                AddDeviceFailure::TooManyDevices => CreateDeviceFailure::TooManyDevices,
                AddDeviceFailure::UnknownUser => CreateDeviceFailure::NotLoggedIn,
                AddDeviceFailure::RandomnessFailed => CreateDeviceFailure::RandomnessFailed,
                AddDeviceFailure::DatabaseFailed => CreateDeviceFailure::DatabaseFailed,
            };
        }
        // Never the password.
        $this->logger->info('Device added', ['user' => $user->id, 'device' => $created->device->id]);

        return new CreatedDevice(self::deviceView($created->device), $user->email, $created->password->grouped());
    }

    /**
     * Revokes one of the caller's devices. It needs a login and no
     * permission; a device of another account is unknown.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function revokeDevice(string $id): ?RevokeDeviceFailure
    {
        $user = $this->security->principal()->user;
        if (null === $user) {
            return RevokeDeviceFailure::NotLoggedIn;
        }
        $refused = $this->assembly()->devices()->revoke($user->value, $id);
        if (null !== $refused) {
            return match ($refused) {
                EndDeviceFailure::UnknownDevice => RevokeDeviceFailure::UnknownDevice,
                EndDeviceFailure::DatabaseFailed => RevokeDeviceFailure::DatabaseFailed,
            };
        }
        $this->logger->info('Device revoked', ['user' => $user->value, 'device' => $id]);

        return null;
    }

    /**
     * Whether the account must keep its member: only administrators may
     * use the CMS without one (PRD 005), and a blocked account uses
     * nothing. An unknown account needs none. The feature that links
     * members asks before it removes a link, whoever the caller is, so it
     * checks no permission; it reveals only this.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function needsMember(string $userId): bool|NeedsMemberFailure
    {
        $user = $this->assembly()->accounts()->user($userId);
        if ($user instanceof UserFailure) {
            return match ($user) {
                UserFailure::UnknownUser => false,
                UserFailure::DatabaseFailed => NeedsMemberFailure::DatabaseFailed,
            };
        }

        return null === $user->adminAt && null === $user->blockedAt;
    }

    /**
     * Whether the account administers the CMS and is not blocked. An
     * unknown account is none. Profiles show it to whoever may see the
     * member, so it checks no permission; it reveals only this.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function isAdministrator(string $userId): AdministratorFailure|bool
    {
        $user = $this->assembly()->accounts()->user($userId);
        if ($user instanceof UserFailure) {
            return match ($user) {
                UserFailure::UnknownUser => false,
                UserFailure::DatabaseFailed => AdministratorFailure::DatabaseFailed,
            };
        }

        return null !== $user->adminAt && null === $user->blockedAt;
    }

    /**
     * Logs a user in and starts a new session. The session the request
     * came with, if any, is ended first.
     *
     * @param null|string $clientAddress the connecting address (REMOTE_ADDR), for throttling
     */
    #[Unprotected]
    #[\NoDiscard]
    public function login(string $email, #[\SensitiveParameter] string $password, #[\SensitiveParameter] ?string $currentSessionToken, ?string $clientAddress): LoginFailure|LoginResult
    {
        $assembly = $this->assembly();

        $user = $assembly->logins()->login($email, $password, $clientAddress);
        if ($user instanceof CheckLoginFailure) {
            return match (true) {
                $user instanceof LoginDelayed => new LoginThrottled($user->retryAfterSeconds),
                $user instanceof LoginRefused => match ($user) {
                    LoginRefused::InvalidCredentials => LoginFailed::InvalidCredentials,
                    LoginRefused::DatabaseFailed => LoginFailed::DatabaseFailed,
                },
            };
        }

        if (null !== $currentSessionToken && $assembly->sessions()->end($currentSessionToken) instanceof EndSessionFailure) {
            return LoginFailed::DatabaseFailed;
        }
        $token = $assembly->sessions()->start($user->id);
        if ($token instanceof StartSessionFailure) {
            return match ($token) {
                StartSessionFailure::RandomnessFailed => LoginFailed::RandomnessFailed,
                StartSessionFailure::DatabaseFailed => LoginFailed::DatabaseFailed,
            };
        }
        $principal = $assembly->principalFactory()->user($user);
        if ($principal instanceof UserPrincipalFailure) {
            return match ($principal) {
                UserPrincipalFailure::CorruptUserId => LoginFailed::CorruptUserId,
                UserPrincipalFailure::DatabaseFailed => LoginFailed::DatabaseFailed,
            };
        }

        return new LoginResult($token, $this->session($user, $principal));
    }

    /**
     * Ends the session of this token, if it exists.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function logout(#[\SensitiveParameter] ?string $sessionToken): ?LogoutFailure
    {
        if (null === $sessionToken) {
            return null;
        }

        return $this->assembly()->sessions()->end($sessionToken) instanceof EndSessionFailure ? LogoutFailure::DatabaseFailed : null;
    }

    /**
     * The caller of this request: its user, if any, its permissions, and
     * how many requests its app may run at once (ADR 051).
     */
    #[Unprotected]
    #[\NoDiscard]
    public function currentSession(): CurrentSession|CurrentSessionFailure
    {
        $principal = $this->security->principal();
        if (null === $principal->user) {
            return self::visitorSession($principal);
        }
        $user = $this->assembly()->principals()->activeUser($principal->user->value);
        if ($user instanceof ActiveUserFailure) {
            return match ($user) {
                ActiveUserFailure::NotFound, ActiveUserFailure::Blocked => self::visitorSession($principal),
                ActiveUserFailure::DatabaseFailed => CurrentSessionFailure::DatabaseFailed,
            };
        }

        return $this->session($user, $principal);
    }

    /**
     * Mails a reset link, valid for 1 hour, to the active account with
     * this e-mail address; it replaces every older link of the account.
     * The answer is the same whether or not such an account exists:
     * unknown and blocked accounts get no mail, an address gets at most
     * 3 reset mails per hour, and a link that cannot be issued or mailed
     * is only logged. Only failures that do not depend on the address
     * are returned: mail is unavailable, the client address asks too
     * often, or the database fails before the account is looked up.
     *
     * @param null|string $clientAddress the connecting address (REMOTE_ADDR), for throttling
     */
    #[Unprotected]
    #[\NoDiscard]
    public function requestPasswordReset(string $email, ?string $clientAddress): ?RequestPasswordResetFailure
    {
        $failure = $this->assembly()->passwordResets()->requestReset($email, $clientAddress);
        if (!$failure instanceof RequestResetFailure) {
            return null;
        }

        return match (true) {
            $failure instanceof ResetDelayed => new PasswordResetThrottled($failure->retryAfterSeconds),
            $failure instanceof RequestResetRefused => match ($failure) {
                RequestResetRefused::MainAddressMissing => PasswordResetUnavailable::MainAddressMissing,
                RequestResetRefused::MailNotConfigured => PasswordResetUnavailable::MailNotConfigured,
                RequestResetRefused::DatabaseFailed => PasswordResetUnavailable::DatabaseFailed,
            },
        };
    }

    /**
     * The account a password link belongs to and what the link is for,
     * without using it up.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function inspectPasswordLink(#[\SensitiveParameter] string $token): InspectPasswordLinkFailure|PasswordLinkView
    {
        $found = $this->assembly()->passwordLinks()->find($token);
        if ($found instanceof FindLinkFailure) {
            return match ($found) {
                FindLinkFailure::Invalid => InspectPasswordLinkFailure::InvalidLink,
                FindLinkFailure::CorruptRecord => InspectPasswordLinkFailure::CorruptRecord,
                FindLinkFailure::DatabaseFailed => InspectPasswordLinkFailure::DatabaseFailed,
            };
        }

        return new PasswordLinkView(self::purpose($found->link->kind), $found->user->displayName, $found->user->email);
    }

    /**
     * Sets the password with a password link and logs the account in: the
     * link is used up, every session of the account ends, and a new one
     * starts. The session the request came with, if any, ends as well. A
     * rejected password keeps the link valid.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function usePasswordLink(#[\SensitiveParameter] string $token, #[\SensitiveParameter] string $password, #[\SensitiveParameter] ?string $currentSessionToken): LoginResult|UsePasswordLinkFailure
    {
        $assembly = $this->assembly();

        $user = $assembly->passwordLinks()->use($token, $password);
        if ($user instanceof UseLinkFailure) {
            return match ($user) {
                UseLinkFailure::Invalid => UsePasswordLinkFailure::InvalidLink,
                UseLinkFailure::PasswordTooShort => UsePasswordLinkFailure::PasswordTooShort,
                UseLinkFailure::PasswordTooLong => UsePasswordLinkFailure::PasswordTooLong,
                UseLinkFailure::CorruptRecord => UsePasswordLinkFailure::CorruptRecord,
                UseLinkFailure::DatabaseFailed => UsePasswordLinkFailure::DatabaseFailed,
            };
        }
        $this->logger->info('Password set with a link', ['user' => $user->id]);

        if (null !== $currentSessionToken && $assembly->sessions()->end($currentSessionToken) instanceof EndSessionFailure) {
            return UsePasswordLinkFailure::DatabaseFailed;
        }
        $sessionToken = $assembly->sessions()->start($user->id);
        if ($sessionToken instanceof StartSessionFailure) {
            return match ($sessionToken) {
                StartSessionFailure::RandomnessFailed => UsePasswordLinkFailure::RandomnessFailed,
                StartSessionFailure::DatabaseFailed => UsePasswordLinkFailure::DatabaseFailed,
            };
        }
        $principal = $assembly->principalFactory()->user($user);
        if ($principal instanceof UserPrincipalFailure) {
            return match ($principal) {
                UserPrincipalFailure::CorruptUserId => UsePasswordLinkFailure::CorruptUserId,
                UserPrincipalFailure::DatabaseFailed => UsePasswordLinkFailure::DatabaseFailed,
            };
        }

        return new LoginResult($sessionToken, $this->session($user, $principal));
    }

    /**
     * Creates the first user, an administrator. The setup
     * flow calls it; it fails as soon as any user exists.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function createFirstAdministrator(string $email, string $displayName, #[\SensitiveParameter] string $password): ?CreateFirstAdministratorFailure
    {
        $user = $this->assembly()->accounts()->createFirstAdministrator($email, $displayName, $password);
        if ($user instanceof CreateFirstAccountFailure) {
            return match ($user) {
                CreateFirstAccountFailure::UsersExist => CreateFirstAdministratorFailure::UsersExist,
                CreateFirstAccountFailure::InvalidEmail => CreateFirstAdministratorFailure::InvalidEmail,
                CreateFirstAccountFailure::InvalidDisplayName => CreateFirstAdministratorFailure::InvalidDisplayName,
                CreateFirstAccountFailure::PasswordTooShort => CreateFirstAdministratorFailure::PasswordTooShort,
                CreateFirstAccountFailure::PasswordTooLong => CreateFirstAdministratorFailure::PasswordTooLong,
                CreateFirstAccountFailure::RandomnessFailed => CreateFirstAdministratorFailure::RandomnessFailed,
                CreateFirstAccountFailure::DatabaseFailed => CreateFirstAdministratorFailure::DatabaseFailed,
            };
        }
        $this->logger->info('First administrator created', ['user' => $user->id]);

        return null;
    }

    /**
     * Every account, ordered by display name, with its groups and
     * permissions. Those of a blocked account are what it would hold
     * unblocked.
     *
     * @return list<UserAccount>|UsersFailure
     */
    #[\NoDiscard]
    public function users(): array|UsersFailure
    {
        $denied = $this->security->require(AccessPermission::ManageUsers);
        if (null !== $denied) {
            return new UsersDenied($denied->principalIsAnonymous);
        }
        $users = $this->assembly()->accounts()->users();
        if ($users instanceof AccountUsersFailure) {
            return UsersUnavailable::DatabaseFailed;
        }
        $principals = $this->assembly()->principalFactory();
        $caller = $this->security->principal();
        $administers = $caller->holds(AccessPermission::AdministerUsers);
        $accounts = [];
        foreach ($users as $user) {
            $grants = $principals->grants($user);
            if ($grants instanceof GrantsFailure) {
                return UsersUnavailable::DatabaseFailed;
            }
            $principal = $principals->principal($user, $grants);
            if ($principal instanceof PrincipalFailure) {
                return UsersUnavailable::CorruptUserId;
            }
            $accounts[] = new UserAccount(
                $user->id,
                $user->email,
                $user->displayName,
                null !== $user->adminAt,
                null !== $user->blockedAt,
                null !== $user->passwordHash,
                array_map(static fn (NamedGroup $group): UserGroup => new UserGroup($group->reference, $group->displayName, $group->kind), $grants->groups),
                $principal->permissionNames,
                $administers && $user->id !== $caller->user?->value,
            );
        }

        return $accounts;
    }

    /**
     * Every account with its name and e-mail address, ordered by display
     * name, blocked or not.
     *
     * @return AccountSummariesFailure|list<AccountSummary>
     */
    #[\NoDiscard]
    public function accountSummaries(): AccountSummariesFailure|array
    {
        $denied = $this->security->require(AccessPermission::ViewUsers);
        if (null !== $denied) {
            return new AccountSummariesDenied($denied->principalIsAnonymous);
        }
        $users = $this->assembly()->accounts()->users();
        if ($users instanceof AccountUsersFailure) {
            return AccountSummariesUnavailable::DatabaseFailed;
        }

        return array_map(static fn (User $user): AccountSummary => new AccountSummary($user->id, $user->displayName, $user->email), $users);
    }

    /**
     * The display names of the accounts with these IDs, for features that
     * show who did something, such as the log of the Activity feature.
     * IDs without an account are left out: the account was deleted.
     *
     * It checks no permission of its own. Callers must check theirs
     * before they ask, the permission to see what the IDs come with,
     * such as activity.log.read for the entries of the log.
     *
     * @param list<string> $ids
     *
     * @return array<string, string>|DisplayNamesFailure the names by user ID
     */
    #[Unprotected]
    #[\NoDiscard]
    public function displayNames(array $ids): array|DisplayNamesFailure
    {
        $names = $this->assembly()->accounts()->displayNames($ids);

        return $names instanceof AccountDisplayNamesFailure ? DisplayNamesFailure::DatabaseFailed : $names;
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
        $denied = $this->security->require(AccessPermission::ViewUsers);
        if (null !== $denied) {
            return new LoginAddressesDenied($denied->principalIsAnonymous);
        }
        $addresses = $this->assembly()->accounts()->loginAddresses($userIds);

        return $addresses instanceof AccountLoginAddressesFailure ? LoginAddressesUnavailable::DatabaseFailed : $addresses;
    }

    /**
     * Creates an account without a password, which cannot log in until a
     * password is set.
     *
     * @return CreateUserFailure|string the ID of the new user
     */
    #[\NoDiscard]
    public function createUser(string $email, string $displayName): CreateUserFailure|string
    {
        $denied = $this->security->require(AccessPermission::ManageUsers);
        if (null !== $denied) {
            return new CreateUserDenied($denied->principalIsAnonymous);
        }
        $user = $this->assembly()->accounts()->createUser($email, $displayName);
        if ($user instanceof CreateAccountFailure) {
            return match ($user) {
                CreateAccountFailure::InvalidEmail, CreateAccountFailure::InvalidDisplayName => CreateUserRefused::InvalidData,
                CreateAccountFailure::EmailTaken => CreateUserRefused::EmailTaken,
                CreateAccountFailure::RandomnessFailed => CreateUserRefused::RandomnessFailed,
                CreateAccountFailure::DatabaseFailed => CreateUserRefused::DatabaseFailed,
            };
        }
        $this->logger->info('User created', ['user' => $user->id]);

        return $user->id;
    }

    /**
     * Whether password links can be mailed now, for the user
     * administration that offers to mail them.
     */
    #[\NoDiscard]
    public function linkMailAvailability(): LinkMailAvailability|LinkMailAvailabilityFailure
    {
        $denied = $this->security->require(AccessPermission::ManageUsers);
        if (null !== $denied) {
            return new LinkMailAvailabilityFailure($denied->principalIsAnonymous);
        }
        $unavailable = $this->assembly()->linkMailing()->checkMailAvailability();

        return new LinkMailAvailability(null === $unavailable ? null : self::unavailable($unavailable));
    }

    /**
     * Issues a link that sets the password of the account, valid for
     * 7 days, and cancels every older link of the account (ADR 030). An
     * account without a password gets an activation link, any other a
     * reset link; its password stays valid until the link is used. A link
     * for an administrator needs administrators' rights, which are never
     * lent.
     *
     * A link to mail needs a mail server and the main address; without
     * them no link is issued, so an older one stays valid. If the mail
     * fails after the link was issued, the caller gets the link to pass
     * on. A shown reset link is announced to the account holder by mail;
     * if that fails, it is only logged.
     */
    #[\NoDiscard]
    public function issuePasswordLink(string $userId, LinkDelivery $delivery): IssuedPasswordLink|IssuePasswordLinkFailure
    {
        $denied = $this->security->require(AccessPermission::PasswordLinksIssue);
        if (null !== $denied) {
            return new IssuePasswordLinkDenied($denied->principalIsAnonymous);
        }
        $assembly = $this->assembly();
        $user = $assembly->accounts()->user($userId);
        if ($user instanceof UserFailure) {
            return match ($user) {
                UserFailure::UnknownUser => IssuePasswordLinkRefused::UnknownUser,
                UserFailure::DatabaseFailed => IssuePasswordLinkRefused::DatabaseFailed,
            };
        }
        if (null !== $user->adminAt) {
            $denied = $this->security->require(AccessPermission::AdministerUsers);
            if (null !== $denied) {
                return new IssuePasswordLinkDenied($denied->principalIsAnonymous);
            }
        }
        if (LinkDelivery::Mail === $delivery) {
            $unavailable = $assembly->linkMailing()->checkMailAvailability();
            if (null !== $unavailable) {
                return match ($unavailable) {
                    CheckMailAvailabilityFailure::MainAddressMissing => IssuePasswordLinkRefused::MainAddressMissing,
                    CheckMailAvailabilityFailure::MailNotConfigured => IssuePasswordLinkRefused::MailNotConfigured,
                };
            }
        }

        $issuer = $this->security->principal()->user?->value;
        $link = $assembly->passwordLinks()->issue($user, PasswordLinkKind::for($user), LinkLifetime::ISSUED_SECONDS, $issuer);
        if ($link instanceof IssueLinkFailure) {
            return match ($link) {
                IssueLinkFailure::RandomnessFailed => IssuePasswordLinkRefused::RandomnessFailed,
                IssueLinkFailure::ConfigurationFailed => IssuePasswordLinkRefused::ConfigurationFailed,
                IssueLinkFailure::DatabaseFailed => IssuePasswordLinkRefused::DatabaseFailed,
            };
        }
        // Who issued which link how; never the token or the address.
        $this->logger->notice('Password link issued', ['issuer' => $issuer, 'user' => $user->id, 'kind' => $link->kind->value, 'delivery' => strtolower($delivery->name)]);

        if (LinkDelivery::Show === $delivery) {
            if (PasswordLinkKind::Reset === $link->kind) {
                $this->announceShownReset($user, $issuer);
            }

            return new IssuedPasswordLink(IssuedLinkOutcome::Shown, self::purpose($link->kind), $link->expiresAt, $link->url, null);
        }
        $problem = self::mailProblem($assembly->linkMailing()->mailLink($user, $link));
        if (null !== $problem) {
            $this->logger->warning('Password link not mailed', ['user' => $user->id, 'problem' => $problem->name]);

            return new IssuedPasswordLink(IssuedLinkOutcome::MailFailed, self::purpose($link->kind), $link->expiresAt, $link->url, $problem);
        }

        return new IssuedPasswordLink(IssuedLinkOutcome::Mailed, self::purpose($link->kind), $link->expiresAt, null, null);
    }

    /**
     * Mails an account without a password a new activation link, valid
     * for 7 days, which cancels every older link of the account. Blocked
     * accounts get none. Registration calls it after accepting a request,
     * lending only access.users.manage (ADR 027).
     *
     * Link visibility: the outcome carries the link only if it was not
     * mailed and the caller really holds access.passwordLinks.issue, for
     * an administrator's account also access.users.administer. A
     * delegation never lends these, so a workflow that lends only
     * access.users.manage never sees a link. When links cannot be mailed
     * at all, a link is issued only for such a caller; for anyone else
     * nothing changes, so an older link stays valid.
     */
    #[\NoDiscard]
    public function sendInvitation(string $userId): InvitationOutcome|SendInvitationFailure
    {
        $denied = $this->security->require(AccessPermission::ManageUsers);
        if (null !== $denied) {
            return new SendInvitationDenied($denied->principalIsAnonymous);
        }
        $assembly = $this->assembly();
        $user = $assembly->accounts()->user($userId);
        if ($user instanceof UserFailure) {
            return match ($user) {
                UserFailure::UnknownUser => SendInvitationRefused::UnknownUser,
                UserFailure::DatabaseFailed => SendInvitationRefused::DatabaseFailed,
            };
        }
        if (null !== $user->passwordHash) {
            return SendInvitationRefused::HasPassword;
        }
        if (null !== $user->blockedAt) {
            return SendInvitationRefused::Blocked;
        }
        $caller = $this->security->principal();
        $showsLink = $caller->holds(AccessPermission::PasswordLinksIssue) && (null === $user->adminAt || $caller->holds(AccessPermission::AdministerUsers));

        $unavailable = $assembly->linkMailing()->checkMailAvailability();
        if (null !== $unavailable && !$showsLink) {
            $this->logger->notice('Invitation not sent', ['user' => $user->id, 'status' => 'unavailable', 'issuer' => $caller->user?->value]);

            return new InvitationOutcome(InvitationStatus::Unavailable, self::unavailable($unavailable), null, null);
        }
        $link = $assembly->passwordLinks()->issue($user, PasswordLinkKind::Activation, LinkLifetime::ISSUED_SECONDS, $caller->user?->value);
        if ($link instanceof IssueLinkFailure) {
            return match ($link) {
                IssueLinkFailure::RandomnessFailed => SendInvitationRefused::RandomnessFailed,
                IssueLinkFailure::ConfigurationFailed => SendInvitationRefused::ConfigurationFailed,
                IssueLinkFailure::DatabaseFailed => SendInvitationRefused::DatabaseFailed,
            };
        }
        if (null !== $unavailable) {
            $this->logger->notice('Invitation not sent', ['user' => $user->id, 'status' => 'unavailable', 'issuer' => $caller->user?->value]);

            return new InvitationOutcome(InvitationStatus::Unavailable, self::unavailable($unavailable), $link->url, $link->expiresAt);
        }
        $problem = self::mailProblem($assembly->linkMailing()->mailLink($user, $link));
        if (null !== $problem) {
            $this->logger->warning('Invitation not sent', ['user' => $user->id, 'status' => 'failed', 'problem' => $problem->name, 'issuer' => $caller->user?->value]);

            return new InvitationOutcome(InvitationStatus::Failed, $problem, $showsLink ? $link->url : null, $showsLink ? $link->expiresAt : null);
        }
        $this->logger->notice('Invitation sent', ['user' => $user->id, 'status' => 'sent', 'issuer' => $caller->user?->value]);

        return new InvitationOutcome(InvitationStatus::Sent, null, null, $link->expiresAt);
    }

    /**
     * Makes the account an administrator, who holds every permission, or
     * takes that away. Nobody changes their own, so no administrator
     * locks themself out by mistake. Only administrators may use the CMS
     * without a member (PRD 005).
     */
    #[\NoDiscard]
    public function setAdministrator(string $userId, bool $administrator): ?SetAdministratorFailure
    {
        $denied = $this->security->require(AccessPermission::AdministerUsers);
        if (null !== $denied) {
            return new SetAdministratorDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->accounts()->setAdministrator($userId, $administrator, $this->isCaller($userId));
        if (null !== $refused) {
            return match ($refused) {
                ChangeAdministratorFailure::UnknownUser => SetAdministratorRefused::UnknownUser,
                ChangeAdministratorFailure::LastAdministrator => SetAdministratorRefused::LastAdministrator,
                ChangeAdministratorFailure::OwnAccount => SetAdministratorRefused::OwnAccount,
                ChangeAdministratorFailure::NoMember => SetAdministratorRefused::NoMember,
                ChangeAdministratorFailure::DatabaseFailed => SetAdministratorRefused::DatabaseFailed,
            };
        }
        $this->logger->info($administrator ? 'Administrator granted' : 'Administrator revoked', ['user' => $userId]);

        return null;
    }

    /**
     * Blocks or unblocks the account. A blocked user is anonymous. Nobody
     * blocks their own account, so no administrator locks themself out.
     * Only administrators may use the CMS without a member (PRD 005).
     */
    #[\NoDiscard]
    public function setBlocked(string $userId, bool $blocked): ?SetBlockedFailure
    {
        $denied = $this->security->require(AccessPermission::AdministerUsers);
        if (null !== $denied) {
            return new SetBlockedDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->accounts()->setBlocked($userId, $blocked, $this->isCaller($userId));
        if (null !== $refused) {
            return match ($refused) {
                ChangeBlockFailure::UnknownUser => SetBlockedRefused::UnknownUser,
                ChangeBlockFailure::LastAdministrator => SetBlockedRefused::LastAdministrator,
                ChangeBlockFailure::OwnAccount => SetBlockedRefused::OwnAccount,
                ChangeBlockFailure::NoMember => SetBlockedRefused::NoMember,
                ChangeBlockFailure::DatabaseFailed => SetBlockedRefused::DatabaseFailed,
            };
        }
        $this->logger->info($blocked ? 'User blocked' : 'User unblocked', ['user' => $userId]);

        return null;
    }

    /**
     * The permissions the group grants its members, such as the holders
     * of a position in the current semester (ADR 036).
     */
    #[\NoDiscard]
    public function groupPermissions(string $groupReference): GroupPermissions|GroupPermissionsFailure
    {
        $denied = $this->security->require(AccessPermission::ManageGroupPermissions);
        if (null !== $denied) {
            return new GroupPermissionsDenied($denied->principalIsAnonymous);
        }
        $permissions = $this->permissionsOf($groupReference);

        return $permissions instanceof GrantedToFailure ? GroupPermissionsUnavailable::DatabaseFailed : $permissions;
    }

    /**
     * Replaces the permissions the group grants its members. Only
     * permissions of the catalog can be granted, so no group holds a
     * permission reserved for administrators.
     *
     * @param list<string> $permissionNames
     */
    #[\NoDiscard]
    public function setGroupPermissions(string $groupReference, array $permissionNames): GroupPermissions|SetGroupPermissionsFailure
    {
        $denied = $this->security->require(AccessPermission::ManageGroupPermissions);
        if (null !== $denied) {
            return new SetGroupPermissionsDenied($denied->principalIsAnonymous);
        }
        foreach ($this->groupLocks as $lock) {
            $locked = $lock->isLocked($groupReference);
            if ($locked instanceof IsLockedFailure) {
                return SetGroupPermissionsRefused::DatabaseFailed;
            }
            if ($locked) {
                return SetGroupPermissionsRefused::Locked;
            }
        }
        $refused = $this->assembly()->groupPermissions()->replace($groupReference, $permissionNames);
        if (null !== $refused) {
            return match (true) {
                $refused instanceof UngrantablePermissions => new PermissionsNotGrantable($refused->names),
                $refused instanceof ReplaceGroupPermissionsRefused => match ($refused) {
                    ReplaceGroupPermissionsRefused::MalformedGroupReference => SetGroupPermissionsRefused::MalformedGroupReference,
                    ReplaceGroupPermissionsRefused::DatabaseFailed => SetGroupPermissionsRefused::DatabaseFailed,
                },
            };
        }
        $this->logger->info('Group permissions changed', ['group' => $groupReference, 'permissions' => $permissionNames]);
        $permissions = $this->permissionsOf($groupReference);

        return $permissions instanceof GrantedToFailure ? SetGroupPermissionsRefused::DatabaseFailed : $permissions;
    }

    private function isCaller(string $userId): bool
    {
        return $userId === $this->security->principal()->user?->value;
    }

    #[\NoDiscard]
    private function permissionsOf(string $groupReference): GrantedToFailure|GroupPermissions
    {
        $granted = $this->assembly()->groupPermissions()->grantedTo([$groupReference]);

        return $granted instanceof GrantedToFailure ? $granted : new GroupPermissions($groupReference, $granted, $this->grantablePermissions());
    }

    /**
     * Tells the account holder that the issuer was shown a reset link
     * for the account. A failure is only logged.
     */
    private function announceShownReset(User $user, ?string $issuerId): void
    {
        if (null === $issuerId) {
            return;
        }
        $issuer = $this->assembly()->accounts()->user($issuerId);
        if ($issuer instanceof UserFailure) {
            $this->logger->warning('Password link notice not sent', ['user' => $user->id, 'failure' => $issuer]);

            return;
        }
        $this->assembly()->linkMailing()->announceShownReset($user, $issuer->displayName);
    }

    private static function unavailable(CheckMailAvailabilityFailure $failure): LinkMailProblem
    {
        return match ($failure) {
            CheckMailAvailabilityFailure::MainAddressMissing => LinkMailProblem::MainAddressMissing,
            CheckMailAvailabilityFailure::MailNotConfigured => LinkMailProblem::MailNotConfigured,
        };
    }

    private static function mailProblem(?MailLinkFailure $failure): ?LinkMailProblem
    {
        return match ($failure) {
            null => null,
            MailLinkFailure::MainAddressMissing => LinkMailProblem::MainAddressMissing,
            MailLinkFailure::MailNotConfigured => LinkMailProblem::MailNotConfigured,
            MailLinkFailure::NotDelivered => LinkMailProblem::NotDelivered,
        };
    }

    private static function deviceView(Device $device): DeviceView
    {
        return new DeviceView($device->id, $device->name, $device->createdAt, $device->lastUsedAt);
    }

    private static function purpose(PasswordLinkKind $kind): PasswordLinkPurpose
    {
        return match ($kind) {
            PasswordLinkKind::Activation => PasswordLinkPurpose::Activation,
            PasswordLinkKind::Reset => PasswordLinkPurpose::Reset,
        };
    }

    private static function visitorSession(Principal $principal): CurrentSession
    {
        return new CurrentSession(null, $principal->permissionNames, self::VISITOR_PARALLEL_REQUESTS);
    }

    private function session(User $user, Principal $principal): CurrentSession
    {
        return new CurrentSession(new SessionUser($user->displayName, $user->email), $principal->permissionNames, $this->parallelRequestLimit->parallelRequests());
    }

    private function assembly(): AccessAssembly
    {
        return $this->assembly ??= new AccessAssembly(
            $this->persistence,
            $this->clock,
            $this->logger,
            $this->configuration,
            $this->mailer,
            self::names($this->permissions),
            self::names($this->alwaysGrantedPermissions),
            $this->permissionSources,
            array_map(static fn (GrantablePermission $permission): string => $permission->name, $this->grantablePermissions()),
            $this->impliedPermissions(),
            $this->memberLink,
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
