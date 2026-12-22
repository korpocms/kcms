<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\App\Plugins\DiscoveryPluginInspector;
use Kcms\App\Plugins\PluginRuntime;
use Kcms\App\Presentation\ApiRouter;
use Kcms\App\Presentation\PublicPlaceholderPage;
use Kcms\App\Presentation\UpdateNoticePage;
use Kcms\App\Workflows\AccessAccountDirectory;
use Kcms\App\Workflows\AccessFirstAdministratorCreator;
use Kcms\App\Workflows\AccessRegistrationAccountCreator;
use Kcms\App\Workflows\ArchivedPositionLock;
use Kcms\App\Workflows\KartellverbandMemberFields;
use Kcms\App\Workflows\MemberPermissionSource;
use Kcms\App\Workflows\MembersMemberDirectory;
use Kcms\App\Workflows\MembersRegistrationMemberships;
use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\DatabaseLogSink;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Core\Http\PublicApi\OriginCheck;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Logging\PublicApi\ErrorLogSink;
use Kcms\Core\Logging\PublicApi\Log;
use Kcms\Core\Network\PublicApi\HttpClient;
use Kcms\Core\Network\PublicApi\LoopMarker;
use Kcms\Core\Scheduler\PublicApi\ExpiringTable;
use Kcms\Core\Scheduler\PublicApi\Job;
use Kcms\Core\Scheduler\PublicApi\RunStatus;
use Kcms\Core\Scheduler\PublicApi\Scheduler;
use Kcms\Core\Scheduler\PublicApi\Trigger;
use Kcms\Core\Security\PublicApi\Permission;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Access\Presentation\Api\AccessApiEntry;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFacade;
use Kcms\Features\Installation\Presentation\Api\InstallationApiEntry;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandPermission;
use Kcms\Features\Kartellverband\Presentation\Api\KartellverbandApiEntry;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Members\Presentation\Api\MembersApiEntry;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\Features\Packages\Domain\PublicApi\PackagesPermission;
use Kcms\Features\Packages\Presentation\Api\PackagesApiEntry;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationPermission;
use Kcms\Features\Registration\Presentation\Api\RegistrationApiEntry;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersPermission;
use Kcms\Features\Semesters\Presentation\Api\SemestersApiEntry;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Domain\PublicApi\SystemPermission;
use Kcms\Features\System\Presentation\Api\SystemApiEntry;
use Kcms\PluginApi\PluginDatabase;
use Psr\Log\LoggerInterface;

/**
 * Builds the application for one request and handles it. The front
 * controllers in public/ call it after reading the paths file; nothing
 * else depends on Composition (ADR 026).
 *
 * Core modules and facades are wired by hand through memoized methods, so
 * a request builds only what it uses. The database, for example, is
 * connected only when an operation or the log sink needs it.
 *
 * Until the setup is finished (ADR 025), only the setup operations and
 * the health check are routed, and every caller is anonymous: the session
 * is not looked up, so no feature touches a database that may not exist.
 *
 * After the response, where the runtime can finish it early, the kernel
 * runs due scheduled work (ADR 033); never before the setup is finished.
 */
final class Kernel
{
    private const string CORRELATION_HEADER = 'X-Correlation-Id';

    private ?Clock $clock = null;

    private ?InstallationConfiguration $configuration = null;

    private ?Log $log = null;

    private bool $persistenceResolved = false;

    private ?Persistence $persistence = null;

    private ?Security $security = null;

    private bool $accessResolved = false;

    private ?AccessFacade $access = null;

    private ?InstallationFacade $installation = null;

    private bool $schedulerResolved = false;

    private ?Scheduler $scheduler = null;

    private bool $packagesResolved = false;

    private ?PackagesFacade $packages = null;

    private ?MembersFacade $members = null;

    private ?KartellverbandFacade $kartellverband = null;

    private ?SemestersFacade $semesters = null;

    private ?RegistrationFacade $registration = null;

    private bool $pluginRuntimeResolved = false;

    private ?PluginRuntime $pluginRuntime = null;

    /**
     * @param array<string, string> $environment
     * @param null|string           $documentRoot the directory of the front controllers; public/ of the code directory if null
     */
    public function __construct(
        private readonly InstallationPaths $paths,
        private readonly array $environment = [],
        private readonly ?string $documentRoot = null,
    ) {}

    /**
     * The kernel for the array the paths file returned.
     *
     * @param string $documentRoot the directory of the front controllers and the paths file
     */
    public static function fromPathsFile(mixed $paths, string $documentRoot): self
    {
        return new self(InstallationPaths::fromPathsFile($paths), getenv(), $documentRoot);
    }

    /**
     * Handles a request below /api/.
     */
    public function handleApi(): void
    {
        $this->handle($this->respondToApi(...));
    }

    /**
     * The response to a request below /api/, without sending it. The
     * integration tests call it directly.
     */
    public function respondToApi(Request $request): Response
    {
        $retryAfter = $this->configuration()->updatePauseRetryAfter();
        if (null !== $retryAfter && $this->settleUpdate()) {
            $retryAfter = null;
        }
        if (null !== $retryAfter) {
            // The pause notice triggers the next update step (ADR 018,
            // ADR 033), so the tick stays available during the pause.
            $system = SystemApiEntry::TICK_OPERATION === OperationRegistry::operationId($request) ? $this->system() : null;

            return null === $system ? Problem::maintenance($retryAfter)->toResponse() : $this->pauseRouter($system)->handle($request);
        }

        return $this->apiRouter()->handle($request);
    }

    /**
     * Handles a request for a public page.
     */
    public function handlePublicPage(): void
    {
        $this->handle($this->respondToPublicPage(...));
    }

    /**
     * The response to a request for a public page: during an update pause
     * the notice page (ADR 018), which triggers the next update step.
     */
    public function respondToPublicPage(Request $request): Response
    {
        $retryAfter = $this->configuration()->updatePauseRetryAfter();
        if (null !== $retryAfter && !$this->settleUpdate()) {
            return new UpdateNoticePage()->render($retryAfter);
        }

        return new PublicPlaceholderPage()->render();
    }

    /**
     * Settles an update whose new code is active (ADR 017), if the pause
     * names one: this request runs on the new code, so it runs the smoke
     * test, which completes the update or rolls it back.
     *
     * @return bool whether the pause has ended with the new code active
     */
    public function settleUpdate(): bool
    {
        $updateId = $this->configuration()->updatePauseVerifying();
        $packages = null === $updateId ? null : $this->packages();
        if (null === $updateId || null === $packages) {
            return false;
        }

        // The smoke test dispatches an API operation, which authenticates
        // its own principal; a kernel of its own keeps this request's
        // Security unset for the request that follows.
        return $packages->settleUpdate($updateId, fn (): ?string => new UpdateSmokeTest(new self($this->paths, $this->environment, $this->documentRoot))->problem());
    }

    public function clock(): Clock
    {
        return $this->clock ??= new SystemClock();
    }

    public function configuration(): InstallationConfiguration
    {
        return $this->configuration ??= new InstallationConfiguration(
            $this->paths,
            new ConfigurationStore($this->paths->configDirectory()),
            $this->environment,
        );
    }

    public function log(): Log
    {
        if (null === $this->log) {
            $configuration = $this->configuration();
            $persistence = $this->persistence();
            $this->log = new Log(
                clock: $this->clock(),
                sink: null === $persistence ? null : new DatabaseLogSink($persistence),
                fallbackSink: new ErrorLogSink(),
                debug: $configuration->debug(),
                retentionDays: $configuration->logRetentionDays(),
            );
            $this->log->flushOnShutdown();
        }

        return $this->log;
    }

    /**
     * The database handle, or null while no database is configured.
     */
    public function persistence(): ?Persistence
    {
        if (!$this->persistenceResolved) {
            $settings = $this->configuration()->database();
            $this->persistence = null === $settings ? null : new Persistence(
                $settings,
                $this->configuration()->cacheDirectory(),
                $this->paths->isDevelopmentRelease(),
                $this->entityDirectories(),
            );
            $this->persistenceResolved = true;
        }

        return $this->persistence;
    }

    /**
     * The migration runner, or null while no database is configured.
     */
    public function migrationRunner(): ?MigrationRunner
    {
        $persistence = $this->persistence();

        return null === $persistence ? null : new MigrationRunner($persistence, $this->log()->channel('database'));
    }

    /**
     * The permission check of this request (ADR 027). The API router
     * authenticates it with the request's principal before dispatch.
     */
    public function security(): Security
    {
        return $this->security ??= new Security($this->log()->channel('security'));
    }

    /**
     * The Access facade, or null while no database is configured.
     */
    public function access(): ?AccessFacade
    {
        if (!$this->accessResolved) {
            $persistence = $this->persistence();
            $members = $this->members();
            $semesters = $this->semesters();
            $this->access = null === $persistence || null === $members || null === $semesters ? null : new AccessFacade(
                $persistence,
                $this->clock(),
                $this->security(),
                $this->log()->channel('access'),
                $this->permissions(),
                $this->alwaysGrantedPermissions(),
                [new MemberPermissionSource($members, $semesters, $this->clock())],
                [new ArchivedPositionLock($semesters)],
            );
            $this->accessResolved = true;
        }

        return $this->access;
    }

    /**
     * Runs due scheduled work for the cron script (ADR 033), with the same
     * lock and budget as the request triggers, and writes the log.
     *
     * @return int the exit code: 0, or 1 if the scheduler failed
     */
    public function runCron(): int
    {
        $log = $this->log();

        try {
            if (!$this->installation()->isInstalled()) {
                return 0;
            }
            $this->settleUpdate();

            return RunStatus::Failed === $this->scheduler()?->runDueWork(Trigger::Cron)->status ? 1 : 0;
        } catch (\Throwable $error) {
            $log->channel('scheduler')->critical('Cron run failed', ['exception' => $error]);

            return 1;
        } finally {
            $log->flush();
        }
    }

    /**
     * The scheduler (ADR 033), or null while no database is configured.
     */
    public function scheduler(): ?Scheduler
    {
        if (!$this->schedulerResolved) {
            $persistence = $this->persistence();
            $this->scheduler = null === $persistence ? null : new Scheduler(
                $persistence,
                $this->clock(),
                $this->log()->channel('scheduler'),
                $this->paths,
                $this->jobs(),
                $this->expiringTables(),
            );
            $this->schedulerResolved = true;
        }

        return $this->scheduler;
    }

    /**
     * The System facade, or null while the setup is not finished or no
     * database is configured.
     */
    public function system(): ?SystemFacade
    {
        $scheduler = $this->installation()->isInstalled() ? $this->scheduler() : null;

        return null === $scheduler ? null : new SystemFacade($scheduler, $this->security(), $this->paths);
    }

    /**
     * The Kartellverband facade, or null while no database is configured.
     */
    public function kartellverband(): ?KartellverbandFacade
    {
        $persistence = $this->persistence();

        return null === $persistence ? null : $this->kartellverband ??= new KartellverbandFacade($persistence, $this->security());
    }

    /**
     * The Members facade, or null while no database is configured.
     */
    public function members(): ?MembersFacade
    {
        $persistence = $this->persistence();

        return null === $persistence ? null : $this->members ??= new MembersFacade(
            $persistence,
            $this->clock(),
            $this->security(),
            [new KartellverbandMemberFields($this->kartellverband ??= new KartellverbandFacade($persistence, $this->security()), $this->security())],
            // Lazy: building Access needs this facade for its permission source.
            new AccessAccountDirectory($this->lazyAccess()),
        );
    }

    /**
     * The Registration facade, or null while no database is configured.
     * It creates accounts and members through the Access and Members
     * facades, which check their own permissions.
     */
    public function registration(): ?RegistrationFacade
    {
        $persistence = $this->persistence();
        $access = $this->access();
        $members = $this->members();

        return null === $persistence || null === $access || null === $members ? null : $this->registration ??= new RegistrationFacade(
            $persistence,
            $this->clock(),
            $this->security(),
            $this->log()->channel('registration'),
            new AccessRegistrationAccountCreator($access, $this->security()),
            new MembersRegistrationMemberships($members, $this->security()),
        );
    }

    /**
     * The Semesters facade, or null while no database is configured. It
     * gets its member names from the Members feature.
     */
    public function semesters(): ?SemestersFacade
    {
        $persistence = $this->persistence();
        $members = $this->members();

        return null === $persistence || null === $members ? null : $this->semesters ??= new SemestersFacade(
            $persistence,
            $this->security(),
            new MembersMemberDirectory($members),
        );
    }

    /**
     * The Packages facade, or null while no database is configured.
     */
    public function packages(): ?PackagesFacade
    {
        if (!$this->packagesResolved) {
            $persistence = $this->persistence();
            $this->packages = null === $persistence ? null : new PackagesFacade(
                $persistence,
                $this->clock(),
                $this->security(),
                $this->log()->channel('packages'),
                new DiscoveryPluginInspector(),
                new LazyPluginFrontends($this->pluginRuntime(...)),
                $this->configuration()->linkedPluginDirectories(),
                $this->configuration(),
                $this->documentRoot(),
                HttpClient::forInstallation($this->configuration()),
            );
            $this->packagesResolved = true;
        }

        return $this->packages;
    }

    /**
     * The enabled plugins of this request and their contributions
     * (ADR 011), or null before the setup is finished or while no
     * database is configured. Plugins register on first use.
     */
    public function pluginRuntime(): ?PluginRuntime
    {
        if (!$this->pluginRuntimeResolved) {
            $this->pluginRuntimeResolved = true;
            $persistence = $this->persistence();
            $packages = $this->installation()->isInstalled() ? $this->packages() : null;
            $this->pluginRuntime = null === $persistence || null === $packages ? null : new PluginRuntime(
                $packages,
                $this->security(),
                $this->log()->channel('plugins'),
                fn (string $channel): LoggerInterface => $this->log()->channel($channel),
                $this->paths->storageDirectory().'/plugins',
                static fn (string $tablePrefix): PluginDatabase => new PersistencePluginDatabase($persistence, $tablePrefix),
                array_values(array_unique(array_map(
                    static fn (Permission $permission): string => explode('.', $permission->permissionName())[0],
                    $this->featurePermissions(),
                ))),
            );
        }

        return $this->pluginRuntime;
    }

    /**
     * The Installation facade: the setup flow and whether it is finished.
     */
    public function installation(): InstallationFacade
    {
        return $this->installation ??= new InstallationFacade(
            $this->configuration(),
            $this->documentRoot(),
            $this->clock(),
            $this->log()->channel('installation'),
            new AccessFirstAdministratorCreator($this->lazyAccess()),
        );
    }

    /**
     * The directory of the front controllers and the paths file.
     */
    public function documentRoot(): string
    {
        return $this->documentRoot ?? $this->paths->codeDirectory.'/public';
    }

    /**
     * The API router of this request, also for the smoke test of an update.
     */
    public function apiRouter(): ApiRouter
    {
        $installed = $this->installation()->isInstalled();

        return new ApiRouter(
            $this->operations($installed),
            new OriginCheck($this->configuration()->instanceOrigins()),
            new HealthCheck($this->persistence()),
            new SessionAuthenticator($installed ? $this->access() : null, $this->security(), $this->log()),
            $this->log()->channel('http'),
        );
    }

    /**
     * Every registered permission: the cases of each feature's permission
     * enum and the permissions of the registered plugins (ADR 027).
     *
     * @return list<Permission>
     */
    private function permissions(): array
    {
        return [...$this->featurePermissions(), ...$this->pluginRuntime()?->permissions() ?? []];
    }

    /**
     * @return list<Permission>
     */
    private function featurePermissions(): array
    {
        return [...AccessPermission::cases(), ...KartellverbandPermission::cases(), ...MembersPermission::cases(), ...PackagesPermission::cases(), ...RegistrationPermission::cases(), ...SemestersPermission::cases(), ...SystemPermission::cases()];
    }

    /**
     * The registered permissions every principal holds (ADR 027).
     *
     * @return list<Permission>
     */
    private function alwaysGrantedPermissions(): array
    {
        return [...AccessPermission::alwaysGranted(), ...RegistrationPermission::alwaysGranted(), ...$this->pluginRuntime()?->alwaysGrantedPermissions() ?? []];
    }

    /**
     * The jobs of the features (ADR 033). The scheduler adds its own
     * expiry job.
     *
     * @return list<Job>
     */
    private function jobs(): array
    {
        return $this->packages()?->jobs() ?? [];
    }

    /**
     * The expiring tables of the core modules and features, whose expired
     * rows the expiry job deletes (ADR 033): the log (ADR 035), sessions
     * and login throttling records (ADR 030).
     *
     * @return list<ExpiringTable>
     */
    private function expiringTables(): array
    {
        return [new ExpiringTable(DatabaseLogSink::TABLE), ...AccessFacade::expiringTables()];
    }

    /**
     * The directories with the Doctrine entities of the features
     * (ADR 006), each in its feature's DataAccess.
     *
     * @return list<string>
     */
    private function entityDirectories(): array
    {
        return glob($this->paths->backendDirectory().'/src/Features/*/DataAccess/Entities', GLOB_ONLYDIR) ?: [];
    }

    /**
     * The Access facade, created on first use. The setup needs it only for
     * its last step, when the database is configured and migrated.
     */
    private function lazyAccess(): AccessFacade
    {
        return new \ReflectionClass(AccessFacade::class)->newLazyProxy(
            fn (): AccessFacade => $this->access() ?? throw new \LogicException('No database is configured.'),
        );
    }

    /**
     * The router during the update pause: only the tick, for anonymous
     * callers, so no session is looked up.
     */
    private function pauseRouter(SystemFacade $system): ApiRouter
    {
        $operations = new OperationRegistry();
        $operations->registerRoutes(new SystemApiEntry($system));

        return new ApiRouter(
            $operations,
            new OriginCheck($this->configuration()->instanceOrigins()),
            new HealthCheck($this->persistence()),
            new SessionAuthenticator(null, $this->security(), $this->log()),
            $this->log()->channel('http'),
        );
    }

    private function operations(bool $installed): OperationRegistry
    {
        $operations = new OperationRegistry();
        foreach ($this->apiEntries($installed) as $entry) {
            $operations->registerRoutes($entry);
        }

        return $operations;
    }

    /**
     * The API entries of the features, each created with its facade. Until
     * the setup is finished, only the setup operations exist.
     *
     * @return list<ApiRoutes>
     */
    private function apiEntries(bool $installed): array
    {
        $entries = [new InstallationApiEntry($this->installation())];
        $access = $installed ? $this->access() : null;
        if (null !== $access) {
            $entries[] = new AccessApiEntry($access);
        }
        $system = $installed ? $this->system() : null;
        if (null !== $system) {
            $entries[] = new SystemApiEntry($system);
        }
        $packages = $installed ? $this->packages() : null;
        if (null !== $packages) {
            $entries[] = new PackagesApiEntry($packages);
        }
        $members = $installed ? $this->members() : null;
        if (null !== $members) {
            $entries[] = new MembersApiEntry($members);
        }
        $kartellverband = $installed ? $this->kartellverband() : null;
        if (null !== $kartellverband) {
            $entries[] = new KartellverbandApiEntry($kartellverband);
        }
        $semesters = $installed ? $this->semesters() : null;
        if (null !== $semesters) {
            $entries[] = new SemestersApiEntry($semesters);
        }
        $registration = $installed ? $this->registration() : null;
        if (null !== $registration) {
            $entries[] = new RegistrationApiEntry($registration);
        }
        $plugins = $installed ? $this->pluginRuntime() : null;
        if (null !== $plugins) {
            $entries[] = new PluginApiRoutes($plugins->operations());
        }

        return $entries;
    }

    /**
     * Runs the handler, sends its response, runs due scheduled work if the
     * runtime can finish the response first, and writes the log after the
     * response has reached the client. Errors that escape the handler,
     * such as an unreadable configuration file, become a bare 500.
     *
     * @param \Closure(Request): Response $handler
     */
    private function handle(\Closure $handler): void
    {
        $request = Request::fromGlobals();
        $log = null;

        try {
            $log = $this->log();
            $response = $this->isLoopback($request, $log)
                ? new Problem(508, 'Loop Detected', 'The instance sent this request to itself.')->toResponse()
                : $handler($request);
            $response = $response->withHeader(self::CORRELATION_HEADER, $log->correlationId());
        } catch (\Throwable $error) {
            if (null === $log) {
                error_log('kcms '.$error::class.': '.$error->getMessage());
            } else {
                $log->channel('kernel')->critical('Request failed', ['exception' => $error]);
            }
            $response = Problem::internalError()->toResponse();
        }

        $response->send('HEAD' !== $request->method);
        if (self::finishResponse() && null !== $log) {
            $this->runDueWorkAfterResponse($log);
        }
        $log?->flush();
    }

    /**
     * Whether the request carries this instance's loop marker, which only
     * its own outgoing requests send (ADR 024). Such a request is
     * answered with 508 and logged, so a loopback fails fast.
     */
    private function isLoopback(Request $request, Log $log): bool
    {
        if (!LoopMarker::isOwn($request->header(LoopMarker::HEADER), $this->paths->dataDirectory)) {
            return false;
        }
        $log->channel('network')->error('Loopback request rejected', ['path' => $request->path]);

        return true;
    }

    /**
     * Ends the response for the client while PHP keeps running: under
     * PHP-FPM and LiteSpeed. Elsewhere, due work waits for the browser's
     * tick or cron (ADR 033).
     */
    private static function finishResponse(): bool
    {
        if (function_exists('fastcgi_finish_request')) {
            return fastcgi_finish_request();
        }
        if (function_exists('litespeed_finish_request')) {
            return litespeed_finish_request();
        }

        return false;
    }

    /**
     * Runs due scheduled work after the response (ADR 033), also during
     * the update pause, whose next step it may be (ADR 018). It never runs
     * before the setup is finished.
     */
    private function runDueWorkAfterResponse(Log $log): void
    {
        try {
            if ($this->installation()->isInstalled()) {
                $this->scheduler()?->runDueWork(Trigger::Request);
            }
        } catch (\Throwable $error) {
            $log->channel('scheduler')->critical('Scheduled work failed', ['exception' => $error]);
        }
    }
}
