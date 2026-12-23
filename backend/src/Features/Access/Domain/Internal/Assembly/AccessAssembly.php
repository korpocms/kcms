<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Core\Scheduler\PublicApi\ExpiringTable;
use Kcms\Features\Access\DataAccess\ConfiguredLinkAddress;
use Kcms\Features\Access\DataAccess\DoctrineDeviceRepository;
use Kcms\Features\Access\DataAccess\DoctrineGroupPermissionRepository;
use Kcms\Features\Access\DataAccess\DoctrineLoginAttemptRepository;
use Kcms\Features\Access\DataAccess\DoctrinePasswordLinkRepository;
use Kcms\Features\Access\DataAccess\DoctrineSessionRepository;
use Kcms\Features\Access\DataAccess\DoctrineUserRepository;
use Kcms\Features\Access\DataAccess\DoctrineWork;
use Kcms\Features\Access\DataAccess\Entities\DeviceEntity;
use Kcms\Features\Access\DataAccess\Entities\LoginAttemptEntity;
use Kcms\Features\Access\DataAccess\Entities\PasswordLinkEntity;
use Kcms\Features\Access\DataAccess\Entities\SessionEntity;
use Kcms\Features\Access\DataAccess\Mail\SmtpPasswordLinkMailer;
use Kcms\Features\Access\Domain\Extensions\MemberLink;
use Kcms\Features\Access\Domain\Extensions\PermissionSource;
use Kcms\Features\Access\Domain\Internal\AccountService;
use Kcms\Features\Access\Domain\Internal\DeviceService;
use Kcms\Features\Access\Domain\Internal\GroupPermissionService;
use Kcms\Features\Access\Domain\Internal\LastAdministratorRule;
use Kcms\Features\Access\Domain\Internal\LinkMailing;
use Kcms\Features\Access\Domain\Internal\LoginService;
use Kcms\Features\Access\Domain\Internal\LoginThrottle;
use Kcms\Features\Access\Domain\Internal\PasswordHasher;
use Kcms\Features\Access\Domain\Internal\PasswordLinkService;
use Kcms\Features\Access\Domain\Internal\PasswordPolicy;
use Kcms\Features\Access\Domain\Internal\PasswordResetService;
use Kcms\Features\Access\Domain\Internal\PrincipalFactory;
use Kcms\Features\Access\Domain\Internal\PrincipalResolver;
use Kcms\Features\Access\Domain\Internal\ResetThrottle;
use Kcms\Features\Access\Domain\Internal\SessionLifetime;
use Kcms\Features\Access\Domain\Internal\SessionService;
use Kcms\Features\Access\Domain\Ports\UserRepository;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Access feature (ADR 026).
 */
final class AccessAssembly
{
    private ?SessionService $sessions = null;

    private ?PrincipalResolver $principals = null;

    private ?PrincipalFactory $principalFactory = null;

    private ?UserRepository $users = null;

    private ?PasswordHasher $hasher = null;

    private ?DoctrineWork $doctrine = null;

    /**
     * @param list<string>                $registeredPermissions    the names of all registered permissions
     * @param list<string>                $alwaysGrantedPermissions the names every principal holds
     * @param list<PermissionSource>      $permissionSources
     * @param list<string>                $grantablePermissions     the names of the permissions groups can be granted
     * @param array<string, list<string>> $impliedPermissions       the names each permission implies, by name
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly InstallationConfiguration $configuration,
        private readonly Mailer $mailer,
        private readonly array $registeredPermissions,
        private readonly array $alwaysGrantedPermissions,
        private readonly array $permissionSources,
        private readonly array $grantablePermissions,
        private readonly array $impliedPermissions = [],
        private readonly ?MemberLink $memberLink = null,
    ) {}

    /**
     * The expiring tables of the feature (ADR 033): sessions, login
     * throttling records, password links, and revoked devices. Their
     * reads already ignore expired rows.
     *
     * @return list<ExpiringTable>
     */
    public static function expiringTables(): array
    {
        return [new ExpiringTable(SessionEntity::TABLE), new ExpiringTable(LoginAttemptEntity::TABLE), new ExpiringTable(PasswordLinkEntity::TABLE), new ExpiringTable(DeviceEntity::TABLE)];
    }

    public function sessions(): SessionService
    {
        return $this->sessions ??= new SessionService(new DoctrineSessionRepository($this->doctrine()), new SessionLifetime(), $this->clock);
    }

    public function principals(): PrincipalResolver
    {
        return $this->principals ??= new PrincipalResolver(
            $this->sessions(),
            $this->users(),
            $this->principalFactory(),
        );
    }

    public function principalFactory(): PrincipalFactory
    {
        return $this->principalFactory ??= new PrincipalFactory($this->registeredPermissions, $this->alwaysGrantedPermissions, $this->groupPermissions(), $this->permissionSources, $this->impliedPermissions);
    }

    public function groupPermissions(): GroupPermissionService
    {
        return new GroupPermissionService(new DoctrineGroupPermissionRepository($this->doctrine()), $this->grantablePermissions);
    }

    public function logins(): LoginService
    {
        return new LoginService(
            $this->users(),
            new DoctrineLoginAttemptRepository($this->doctrine()),
            $this->hasher(),
            new LoginThrottle(),
            $this->clock,
            $this->logger,
        );
    }

    public function accounts(): AccountService
    {
        return new AccountService($this->users(), new PasswordPolicy(), $this->hasher(), $this->clock, new LastAdministratorRule(), $this->memberLink);
    }

    public function passwordLinks(): PasswordLinkService
    {
        return new PasswordLinkService(
            new DoctrinePasswordLinkRepository($this->doctrine()),
            $this->users(),
            new DoctrineSessionRepository($this->doctrine()),
            new PasswordPolicy(),
            $this->hasher(),
            new ConfiguredLinkAddress($this->configuration, $this->logger),
            $this->clock,
        );
    }

    public function devices(): DeviceService
    {
        return new DeviceService(new DoctrineDeviceRepository($this->doctrine()), $this->clock, $this->logger);
    }

    public function passwordResets(): PasswordResetService
    {
        return new PasswordResetService(
            $this->users(),
            new DoctrineLoginAttemptRepository($this->doctrine()),
            new LoginThrottle(),
            new ResetThrottle(),
            $this->passwordLinks(),
            $this->linkMailing(),
            $this->clock,
            $this->logger,
        );
    }

    public function linkMailing(): LinkMailing
    {
        return new LinkMailing(new SmtpPasswordLinkMailer($this->mailer, $this->configuration, $this->logger), $this->clock, $this->logger);
    }

    private function users(): UserRepository
    {
        return $this->users ??= new DoctrineUserRepository($this->doctrine());
    }

    private function doctrine(): DoctrineWork
    {
        return $this->doctrine ??= new DoctrineWork($this->persistence, $this->logger);
    }

    private function hasher(): PasswordHasher
    {
        return $this->hasher ??= new PasswordHasher();
    }
}
