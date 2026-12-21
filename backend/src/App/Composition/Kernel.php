<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\App\Presentation\ApiRouter;
use Kcms\App\Presentation\PublicPlaceholderPage;
use Kcms\App\Presentation\UpdateNoticePage;
use Kcms\App\Workflows\AccessAccountDirectory;
use Kcms\App\Workflows\AccessFirstAdministratorCreator;
use Kcms\App\Workflows\AccessRegistrationAccountCreator;
use Kcms\App\Workflows\KartellverbandMemberFields;
use Kcms\App\Workflows\MemberPermissionSource;
use Kcms\App\Workflows\MembersMemberDirectory;
use Kcms\App\Workflows\MembersRegistrationMemberships;
use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Configuration\PublicApi\CacheDirectoryFailure;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\DatabaseFailure;
use Kcms\Core\Configuration\PublicApi\DebugFailure;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Configuration\PublicApi\InstanceOriginsFailure;
use Kcms\Core\Configuration\PublicApi\LogRetentionDaysFailure;
use Kcms\Core\Configuration\PublicApi\ParsePathsFileFailure;
use Kcms\Core\Configuration\PublicApi\UpdatePause;
use Kcms\Core\Configuration\PublicApi\UpdatePauseFailure;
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
use Kcms\Core\Logging\PublicApi\OpenLogFailure;
use Kcms\Core\Network\PublicApi\ForInstallationFailure;
use Kcms\Core\Network\PublicApi\HttpClient;
use Kcms\Core\Network\PublicApi\LoopMarker;
use Kcms\Core\Result\PublicApi\Failure;
use Kcms\Core\Result\PublicApi\Unrecoverable;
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
use Kcms\Features\Installation\Domain\PublicApi\IsInstalledFailure;
use Kcms\Features\Installation\Presentation\Api\InstallationApiEntry;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandPermission;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Members\Presentation\Api\MembersApiEntry;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationPermission;
use Kcms\Features\Registration\Presentation\Api\RegistrationApiEntry;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersPermission;
use Kcms\Features\Semesters\Presentation\Api\SemestersApiEntry;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Domain\PublicApi\SystemPermission;
use Kcms\Features\System\Presentation\Api\SystemApiEntry;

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
 *
 * Its crash handler, guard(), is the only place in KCMS that catches
 * \Throwable (ADR 037): every entry point runs through it, so a bug or an
 * unhandled error is logged once and ends the request or cron run.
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

    private ?SemestersFacade $semesters = null;

    private ?RegistrationFacade $registration = null;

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
        $installationPaths = InstallationPaths::parsePathsFile($paths);
        if ($installationPaths instanceof ParsePathsFileFailure) {
            // Transitional (ADR 037): the front controllers get a failure to answer in a later slice.
            throw new \InvalidArgumentException(sprintf('Invalid paths file: %s.', $installationPaths->name));
        }

        return new self($installationPaths, getenv(), $documentRoot);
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
        $retryAfter = $this->updatePause()->retryAfter;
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
        $retryAfter = $this->updatePause()->retryAfter;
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
        $updateId = $this->updatePause()->verifying;
        $packages = null === $updateId ? null : $this->packages();
        if (null === $updateId || null === $packages) {
            return false;
        }

        // The smoke test dispatches an API operation, which authenticates
        // its own principal; a kernel of its own keeps this request's
        // Security unset for the request that follows.
        return $packages->settleUpdate($updateId, new UpdateSmokeTest(
            new self($this->paths, $this->environment, $this->documentRoot),
            $this->guard(...),
            $this->log()->channel('packages'),
        ));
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
            $debug = $this->configuration()->debug();
            $retentionDays = $this->configuration()->logRetentionDays();
            if ($debug instanceof DebugFailure || $retentionDays instanceof LogRetentionDaysFailure) {
                // Transitional (ADR 037): App/Composition is migrated in a later slice.
                throw self::invalidConfiguration($debug instanceof DebugFailure ? $debug : $retentionDays);
            }
            $persistence = $this->persistence();
            $log = Log::open(
                clock: $this->clock(),
                sink: null === $persistence ? null : new DatabaseLogSink($persistence),
                fallbackSink: new ErrorLogSink(),
                debug: $debug,
                retentionDays: $retentionDays,
            );
            if ($log instanceof OpenLogFailure) {
                // Transitional (ADR 037): App/Composition is migrated in a later slice.
                throw new \RuntimeException(sprintf('Cannot open the log: %s.', $log->name));
            }
            $this->log = $log;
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
            $database = $this->configuration()->database();
            if ($database instanceof DatabaseFailure) {
                // Transitional (ADR 037): App/Composition is migrated in a later slice.
                throw self::invalidConfiguration($database);
            }
            if (null !== $database->settings) {
                $cacheDirectory = $this->configuration()->cacheDirectory();
                if ($cacheDirectory instanceof CacheDirectoryFailure) {
                    // Transitional (ADR 037): App/Composition is migrated in a later slice.
                    throw self::invalidConfiguration($cacheDirectory);
                }
                $this->persistence = new Persistence(
                    $database->settings,
                    $cacheDirectory,
                    $this->paths->isDevelopmentRelease(),
                    $this->entityDirectories(),
                );
            }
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
            return $this->guard(
                function (): int {
                    if (!$this->isInstalled()) {
                        return 0;
                    }
                    $this->settleUpdate();

                    return RunStatus::Failed === $this->scheduler()?->runDueWork(Trigger::Cron)->status ? 1 : 0;
                },
                static function (\Throwable $error) use ($log): int {
                    $log->channel('scheduler')->critical('Cron run failed', ['exception' => $error]);

                    return 1;
                },
            );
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
        $scheduler = $this->isInstalled() ? $this->scheduler() : null;

        return null === $scheduler ? null : new SystemFacade($scheduler, $this->security(), $this->paths);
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
            $this->log()->channel('members'),
            [new KartellverbandMemberFields(new KartellverbandFacade($persistence, $this->security(), $this->log()->channel('kartellverband')))],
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
            $this->log()->channel('semesters'),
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
                $this->log()->channel('packages'),
                $this->configuration(),
                $this->documentRoot(),
                $this->httpClient(),
            );
            $this->packagesResolved = true;
        }

        return $this->packages;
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
            new AccessFirstAdministratorCreator($this->access(...)),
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
        $installed = $this->isInstalled();

        return new ApiRouter(
            $this->operations($installed),
            new OriginCheck($this->instanceOrigins()),
            new HealthCheck($this->persistence()),
            new SessionAuthenticator($installed ? $this->access() : null, $this->security(), $this->log()),
            $this->log()->channel('http'),
        );
    }

    /**
     * Whether the setup is finished.
     */
    private function isInstalled(): bool
    {
        $installed = $this->installation()->isInstalled();
        if ($installed instanceof IsInstalledFailure) {
            // Transitional (ADR 037): App/Composition is migrated in a later slice.
            throw new \RuntimeException(sprintf('Cannot read the setup record: %s.', $installed->name));
        }

        return $installed;
    }

    /**
     * Every registered permission: the cases of each feature's permission
     * enum (ADR 027).
     *
     * @return list<Permission>
     */
    private function permissions(): array
    {
        return [...AccessPermission::cases(), ...KartellverbandPermission::cases(), ...MembersPermission::cases(), ...RegistrationPermission::cases(), ...SemestersPermission::cases(), ...SystemPermission::cases()];
    }

    /**
     * The registered permissions every principal holds (ADR 027).
     *
     * @return list<Permission>
     */
    private function alwaysGrantedPermissions(): array
    {
        return [...AccessPermission::alwaysGranted(), ...RegistrationPermission::alwaysGranted()];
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
     * The Access facade, created on first use: building Access needs
     * the Members facade, which needs Access.
     */
    private function lazyAccess(): AccessFacade
    {
        return new \ReflectionClass(AccessFacade::class)->newLazyProxy(
            fn (): AccessFacade => $this->access() ?? throw new Unrecoverable('the Access facade exists whenever the Members facade does: both need only the database'),
        );
    }

    /**
     * The guarded HTTP client of this installation (ADR 024).
     */
    private function httpClient(): HttpClient
    {
        $http = HttpClient::forInstallation($this->configuration());
        if ($http instanceof ForInstallationFailure) {
            // Transitional (ADR 037): App/Composition is migrated in a later slice.
            throw self::invalidConfiguration($http);
        }

        return $http;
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
            new OriginCheck($this->instanceOrigins()),
            new HealthCheck($this->persistence()),
            new SessionAuthenticator(null, $this->security(), $this->log()),
            $this->log()->channel('http'),
        );
    }

    private function updatePause(): UpdatePause
    {
        $pause = $this->configuration()->updatePause();
        if ($pause instanceof UpdatePauseFailure) {
            // Transitional (ADR 037): App/Composition is migrated in a later slice.
            throw self::invalidConfiguration($pause);
        }

        return $pause;
    }

    /**
     * @return list<string>
     */
    private function instanceOrigins(): array
    {
        $origins = $this->configuration()->instanceOrigins();
        if ($origins instanceof InstanceOriginsFailure) {
            // Transitional (ADR 037): App/Composition is migrated in a later slice.
            throw self::invalidConfiguration($origins);
        }

        return $origins;
    }

    /**
     * The error that ends the request or cron run through guard() when the
     * installation's configuration cannot be read.
     *
     * Transitional (ADR 037): App/Composition is migrated in a later slice.
     */
    private static function invalidConfiguration(Failure&\UnitEnum $failure): \UnexpectedValueException
    {
        return new \UnexpectedValueException(sprintf('Invalid installation configuration: %s::%s.', $failure::class, $failure->name));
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
        $members = $installed ? $this->members() : null;
        if (null !== $members) {
            $entries[] = new MembersApiEntry($members);
        }
        $semesters = $installed ? $this->semesters() : null;
        if (null !== $semesters) {
            $entries[] = new SemestersApiEntry($semesters);
        }
        $registration = $installed ? $this->registration() : null;
        if (null !== $registration) {
            $entries[] = new RegistrationApiEntry($registration);
        }

        return $entries;
    }

    /**
     * Runs the handler, sends its response, runs due scheduled work if the
     * runtime can finish the response first, and writes the log after the
     * response has reached the client. Errors that escape the handler,
     * such as an unreadable configuration file, become a bare 500; when
     * not even the log can be created, they go to the PHP error log.
     *
     * @param \Closure(Request): Response $handler
     */
    private function handle(\Closure $handler): void
    {
        $request = Request::fromGlobals();
        $log = $this->guard(
            fn (): Log => $this->log(),
            static function (\Throwable $error): ?Log {
                error_log('kcms '.$error::class.': '.$error->getMessage());

                return null;
            },
        );
        $response = null === $log ? Problem::internalError()->toResponse() : $this->guard(
            function () use ($handler, $request, $log): Response {
                $response = $this->isLoopback($request, $log)
                    ? new Problem(508, 'Loop Detected', 'The instance sent this request to itself.')->toResponse()
                    : $handler($request);

                return $response->withHeader(self::CORRELATION_HEADER, $log->correlationId());
            },
            static function (\Throwable $error) use ($log): Response {
                $log->channel('kernel')->critical('Request failed', ['exception' => $error]);

                return Problem::internalError()->toResponse()->withHeader(self::CORRELATION_HEADER, $log->correlationId());
            },
        );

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
        $this->guard(
            function (): null {
                if ($this->isInstalled()) {
                    $this->scheduler()?->runDueWork(Trigger::Request);
                }

                return null;
            },
            static function (\Throwable $error) use ($log): null {
                $log->channel('scheduler')->critical('Scheduled work failed', ['exception' => $error]);

                return null;
            },
        );
    }

    /**
     * The crash handler: runs the work and, if anything escapes it, hands
     * the error to the crash callback, which logs it and returns what the
     * entry point answers instead. This is the only place in KCMS that
     * catches \Throwable (ADR 037): an Unrecoverable, a bug in KCMS's own
     * code, and every error nothing else handles end here.
     *
     * @template T
     *
     * @param \Closure(): T           $work
     * @param \Closure(\Throwable): T $crashed
     *
     * @return T
     */
    private function guard(\Closure $work, \Closure $crashed): mixed
    {
        try {
            return $work();
        } catch (\Throwable $error) {
            return $crashed($error);
        }
    }
}
