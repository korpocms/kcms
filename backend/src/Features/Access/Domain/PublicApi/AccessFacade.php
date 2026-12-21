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
use Kcms\Features\Access\Domain\Internal\Assembly\AccessAssembly;
use Kcms\Features\Access\Domain\Model\AccountProblem;
use Kcms\Features\Access\Domain\Model\AccountRejected;
use Kcms\Features\Access\Domain\Model\CredentialsRejected;
use Kcms\Features\Access\Domain\Model\LoginDelayed;
use Kcms\Features\Access\Domain\Model\User;
use Psr\Log\LoggerInterface;

/**
 * Users, roles, login, and sessions (ADR 027, ADR 030). App/Composition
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
     * @param list<Permission> $permissions                 every registered permission: those of all features and plugins
     * @param list<Permission> $visitorGrantablePermissions those of them that may be granted to the Visitor role
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly array $permissions,
        private readonly array $visitorGrantablePermissions,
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
     * anonymous principal with the Visitor role's permissions.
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
     * Creates the first user, holding the Administrator role. The setup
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
                AccountProblem::UsersExist, AccountProblem::LastAdministrator => AdministratorProblem::UsersExist,
                AccountProblem::InvalidEmail => AdministratorProblem::InvalidEmail,
                AccountProblem::InvalidDisplayName => AdministratorProblem::InvalidDisplayName,
                AccountProblem::PasswordTooShort => AdministratorProblem::PasswordTooShort,
                AccountProblem::PasswordTooLong => AdministratorProblem::PasswordTooLong,
            });
        }
        $this->logger->info('First administrator created', ['user' => $user->id]);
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
            self::names($this->visitorGrantablePermissions),
        );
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
