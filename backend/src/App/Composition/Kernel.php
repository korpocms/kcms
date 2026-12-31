<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\App\Presentation\ApiRouter;
use Kcms\App\Presentation\ContentRouter;
use Kcms\App\Presentation\DownloadsBusyPage;
use Kcms\App\Presentation\PublicPlaceholderPage;
use Kcms\App\Presentation\TransferLimit;
use Kcms\App\Presentation\UpdateNoticePage;
use Kcms\App\Workflows\AccessAccountDirectory;
use Kcms\App\Workflows\AccessActivityUserNames;
use Kcms\App\Workflows\AccessCallerContact;
use Kcms\App\Workflows\AccessFirstAdministratorCreator;
use Kcms\App\Workflows\AccessRegistrationAccountCreator;
use Kcms\App\Workflows\AccessRegistrationInvitations;
use Kcms\App\Workflows\AffiliationsMemberDeletion;
use Kcms\App\Workflows\AffiliationsOrganizationReferences;
use Kcms\App\Workflows\AnyOrganizationReferences;
use Kcms\App\Workflows\ArchivedPositionLock;
use Kcms\App\Workflows\AssignmentsSearchSource;
use Kcms\App\Workflows\BierfamilieContactRelations;
use Kcms\App\Workflows\BierfamilieMemberDeletion;
use Kcms\App\Workflows\ChargierenFeedEntries;
use Kcms\App\Workflows\ChargierenMemberDeletion;
use Kcms\App\Workflows\ChargierenOrganizationReferences;
use Kcms\App\Workflows\DistributionListsMemberDeletion;
use Kcms\App\Workflows\DistributionListsStatusDeletion;
use Kcms\App\Workflows\EventsPhotoDirectory;
use Kcms\App\Workflows\FilesMaintenanceLock;
use Kcms\App\Workflows\FilesPersonNames;
use Kcms\App\Workflows\FilesSearchSource;
use Kcms\App\Workflows\FilesStatusDeletion;
use Kcms\App\Workflows\KartellverbandMemberFields;
use Kcms\App\Workflows\MemberPermissionSource;
use Kcms\App\Workflows\MembersAffiliationsDirectory;
use Kcms\App\Workflows\MembersBierfamilieDirectory;
use Kcms\App\Workflows\MembersBirthdaysDirectory;
use Kcms\App\Workflows\MembersChargierenDirectory;
use Kcms\App\Workflows\MembersCircularAudience;
use Kcms\App\Workflows\MembersCircularSender;
use Kcms\App\Workflows\MembersDistributionListFacts;
use Kcms\App\Workflows\MembersMemberDirectory;
use Kcms\App\Workflows\MembersMemberLink;
use Kcms\App\Workflows\MembersNotfallkontakteDirectory;
use Kcms\App\Workflows\MembersRegistrationMemberships;
use Kcms\App\Workflows\MembersSearchSource;
use Kcms\App\Workflows\NotfallkontakteMemberDeletion;
use Kcms\App\Workflows\OrganizationsAffiliationsDirectory;
use Kcms\App\Workflows\OrganizationsHostDirectory;
use Kcms\App\Workflows\PhotosEventDeletion;
use Kcms\App\Workflows\PhotosPersonNames;
use Kcms\App\Workflows\SemestersMembersGroupDirectory;
use Kcms\App\Workflows\SemestersSearchSource;
use Kcms\App\Workflows\SemestersSemesterCalendar;
use Kcms\App\Workflows\WebsiteUpcomingEvents;
use Kcms\App\Workflows\WorkerParallelRequestLimit;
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
use Kcms\Core\Configuration\PublicApi\PerformanceRetentionDaysFailure;
use Kcms\Core\Configuration\PublicApi\UpdatePause;
use Kcms\Core\Configuration\PublicApi\UpdatePauseFailure;
use Kcms\Core\Database\PublicApi\DatabaseLogReader;
use Kcms\Core\Database\PublicApi\DatabaseLogSink;
use Kcms\Core\Database\PublicApi\DatabasePerformanceStore;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Dav\PublicApi\DavServer;
use Kcms\Core\Dav\PublicApi\DavTreeServer;
use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\ContentEntry;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Core\Http\PublicApi\OriginCheck;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\TransferSlots;
use Kcms\Core\Http\PublicApi\UploadLimit;
use Kcms\Core\Logging\PublicApi\ErrorLogSink;
use Kcms\Core\Logging\PublicApi\Log;
use Kcms\Core\Logging\PublicApi\OpenLogFailure;
use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Core\Mail\PublicApi\MailSettingsStore;
use Kcms\Core\Network\PublicApi\ForInstallationFailure;
use Kcms\Core\Network\PublicApi\HttpClient;
use Kcms\Core\Network\PublicApi\LoopMarker;
use Kcms\Core\Performance\PublicApi\AggregateSink;
use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Core\Performance\PublicApi\RequestMeasurement;
use Kcms\Core\Performance\PublicApi\RequestMeter;
use Kcms\Core\Performance\PublicApi\RequestStart;
use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Core\Rendering\PublicApi\TextRenderer;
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
use Kcms\Features\Access\Domain\PublicApi\AccountPrincipalFailure;
use Kcms\Features\Access\Domain\PublicApi\DevicePrincipalFailure;
use Kcms\Features\Access\Domain\PublicApi\ResolvePrincipalFailure;
use Kcms\Features\Access\Presentation\Api\AccessApiEntry;
use Kcms\Features\Activity\Domain\PublicApi\ActivityFacade;
use Kcms\Features\Activity\Domain\PublicApi\ActivityPermission;
use Kcms\Features\Activity\Presentation\Api\ActivityApiEntry;
use Kcms\Features\Activity\Presentation\Content\ActivityContentEntry;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsFacade;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsPermission;
use Kcms\Features\Affiliations\Presentation\Api\AffiliationsApiEntry;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Domain\PublicApi\AssociationPermission;
use Kcms\Features\Association\Domain\PublicApi\NameFailure;
use Kcms\Features\Association\Presentation\Api\AssociationApiEntry;
use Kcms\Features\Association\Presentation\Content\AppearanceContentEntry;
use Kcms\Features\Association\Presentation\Content\AssociationContentEntry;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieFacade;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamiliePermission;
use Kcms\Features\Bierfamilie\Presentation\Api\BierfamilieApiEntry;
use Kcms\Features\Birthdays\Domain\PublicApi\BirthdaysFacade;
use Kcms\Features\Birthdays\Presentation\Api\BirthdaysApiEntry;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenPermission;
use Kcms\Features\Chargieren\Presentation\Api\ChargierenApiEntry;
use Kcms\Features\Circulars\Domain\PublicApi\CircularsFacade;
use Kcms\Features\Circulars\Domain\PublicApi\CircularsPermission;
use Kcms\Features\Circulars\Presentation\Api\CircularsApiEntry;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsPermission;
use Kcms\Features\DistributionLists\Presentation\Api\DistributionListsApiEntry;
use Kcms\Features\Events\Domain\PublicApi\CalendarFailure;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\EventsPermission;
use Kcms\Features\Events\Domain\PublicApi\FeedAccountFailure;
use Kcms\Features\Events\Domain\PublicApi\FeedFailure;
use Kcms\Features\Events\Presentation\Api\EventsApiEntry;
use Kcms\Features\Events\Presentation\Dav\CalendarCollection;
use Kcms\Features\Files\Domain\PublicApi\EntryAtRefused;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\FilesPermission;
use Kcms\Features\Files\Presentation\Api\FilesApiEntry;
use Kcms\Features\Files\Presentation\Content\FilesContentEntry;
use Kcms\Features\Files\Presentation\Dav\FilesTree;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFacade;
use Kcms\Features\Installation\Domain\PublicApi\IsInstalledFailure;
use Kcms\Features\Installation\Presentation\Api\InstallationApiEntry;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandPermission;
use Kcms\Features\Kartellverband\Presentation\Api\KartellverbandApiEntry;
use Kcms\Features\Members\Domain\PublicApi\ContactsUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Members\Presentation\Api\MembersApiEntry;
use Kcms\Features\Members\Presentation\Dav\ContactsCollection;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\NotfallkontakteFacade;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\NotfallkontaktePermission;
use Kcms\Features\Notfallkontakte\Presentation\Api\NotfallkontakteApiEntry;
use Kcms\Features\Omnisearch\Domain\PublicApi\OmnisearchFacade;
use Kcms\Features\Omnisearch\Presentation\Api\OmnisearchApiEntry;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsPermission;
use Kcms\Features\Organizations\Presentation\Api\OrganizationsApiEntry;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\Features\Packages\Domain\PublicApi\PackagesPermission;
use Kcms\Features\Packages\Presentation\Api\PackagesApiEntry;
use Kcms\Features\Photos\Domain\PublicApi\PhotosFacade;
use Kcms\Features\Photos\Domain\PublicApi\PhotosPermission;
use Kcms\Features\Photos\Presentation\Api\PhotosApiEntry;
use Kcms\Features\Photos\Presentation\Content\PhotosContentEntry;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationPermission;
use Kcms\Features\Registration\Presentation\Api\RegistrationApiEntry;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersPermission;
use Kcms\Features\Semesters\Presentation\Api\SemestersApiEntry;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Domain\PublicApi\SystemPermission;
use Kcms\Features\System\Presentation\Api\SystemApiEntry;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Domain\PublicApi\WebsitePermission;
use Kcms\Features\Website\Presentation\Api\WebsiteApiEntry;
use Kcms\Features\Website\Presentation\Content\WebsiteContentEntry;
use Kcms\Features\Website\Presentation\Html\WebsiteHtmlEntry;

/**
 * Builds the application for one request and handles it. The front
 * controllers in public/ call it after reading the paths file; nothing
 * else depends on Composition (ADR 026).
 *
 * Opening the kernel reads the configuration of the installation and
 * opens the log; an invalid configuration fails there, before any request
 * is handled. Core modules and facades are wired by hand through memoized
 * methods, so a request builds only what it uses. The database, for
 * example, is connected only when an operation or the log sink needs it.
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
final class Kernel implements Entry
{
    private const string CORRELATION_HEADER = 'X-Correlation-Id';

    private const string SERVER_TIMING_HEADER = 'Server-Timing';

    private ?Security $security = null;

    private ?MailSettingsStore $mailSettings = null;

    private bool $mailerResolved = false;

    private ?Mailer $mailer = null;

    private bool $accessResolved = false;

    private ?AccessFacade $access = null;

    private ?InstallationFacade $installation = null;

    private ?AssociationFacade $association = null;

    private bool $schedulerResolved = false;

    private ?Scheduler $scheduler = null;

    private bool $packagesResolved = false;

    private ?PackagesFacade $packages = null;

    private ?MembersFacade $members = null;

    private ?CircularsFacade $circulars = null;

    private ?KartellverbandFacade $kartellverband = null;

    private ?OrganizationsFacade $organizations = null;

    private ?ChargierenFacade $chargieren = null;

    private ?BierfamilieFacade $bierfamilie = null;

    private ?AffiliationsFacade $affiliations = null;

    private ?NotfallkontakteFacade $notfallkontakte = null;

    private ?DistributionListsFacade $distributionLists = null;

    private ?SemestersFacade $semesters = null;

    private ?RegistrationFacade $registration = null;

    private ?EventsFacade $events = null;

    private ?ActivityFacade $activity = null;

    private ?FilesFacade $files = null;
    private ?PhotosFacade $photos = null;

    private ?WebsiteFacade $website = null;

    private ?TransferLimit $transferLimit = null;

    /**
     * The API operations, built once per request for the state of the
     * setup: the router, the operation key, and the budget share them.
     *
     * @var array<int, OperationRegistry>
     */
    private array $operationRegistries = [];

    /**
     * @param array<string, string> $environment
     * @param list<string>          $instanceOrigins
     */
    private function __construct(
        private readonly InstallationPaths $paths,
        private readonly array $environment,
        private readonly ?string $documentRoot,
        private readonly Clock $clock,
        private readonly InstallationConfiguration $configuration,
        private readonly Log $log,
        private readonly int $logRetentionDays,
        private readonly int $performanceRetentionDays,
        private readonly ?Persistence $persistence,
        private readonly array $instanceOrigins,
        private readonly HttpClient $http,
        private readonly bool $debug,
        private readonly RequestMeter $meter,
    ) {}

    /**
     * The entry for the array the paths file returned. If the paths file
     * or the configuration is invalid, the reason goes to the PHP error
     * log, and the entry answers with 500 or exit code 1.
     *
     * @param string $documentRoot the directory of the front controllers and the paths file
     */
    public static function fromPathsFile(mixed $paths, string $documentRoot): Entry
    {
        $installationPaths = InstallationPaths::parsePathsFile($paths);
        if ($installationPaths instanceof ParsePathsFileFailure) {
            error_log(sprintf('kcms Invalid paths file: %s.', $installationPaths->name));

            return new FailedBoot();
        }
        $kernel = self::open($installationPaths, getenv(), $documentRoot);

        return $kernel instanceof OpenKernelFailure ? new FailedBoot($installationPaths) : $kernel;
    }

    /**
     * Reads the configuration of the installation and opens the log of
     * the request or cron run. Why it failed goes to the PHP error log.
     *
     * @param array<string, string> $environment
     * @param null|string           $documentRoot the directory of the front controllers; public/ of the code directory if null
     */
    #[\NoDiscard]
    public static function open(InstallationPaths $paths, array $environment = [], ?string $documentRoot = null): OpenKernelFailure|self
    {
        $clock = new SystemClock();
        $configuration = new InstallationConfiguration($paths, new ConfigurationStore($paths->configDirectory()), $environment);
        $debug = $configuration->debug();
        if ($debug instanceof DebugFailure) {
            return self::invalidConfiguration($debug);
        }
        $retentionDays = $configuration->logRetentionDays();
        if ($retentionDays instanceof LogRetentionDaysFailure) {
            return self::invalidConfiguration($retentionDays);
        }
        $performanceRetentionDays = $configuration->performanceRetentionDays();
        if ($performanceRetentionDays instanceof PerformanceRetentionDaysFailure) {
            return self::invalidConfiguration($performanceRetentionDays);
        }
        $database = $configuration->database();
        if ($database instanceof DatabaseFailure) {
            return self::invalidConfiguration($database);
        }
        // One meter per kernel: it measures the request, and the
        // persistence reports every statement to it (ADR 045).
        $meter = new RequestMeter($clock);
        $persistence = null;
        if (null !== $database->settings) {
            $cacheDirectory = $configuration->cacheDirectory();
            if ($cacheDirectory instanceof CacheDirectoryFailure) {
                return self::invalidConfiguration($cacheDirectory);
            }
            $persistence = new Persistence(
                $database->settings,
                $cacheDirectory,
                $paths->isDevelopmentRelease(),
                // The directories with the Doctrine entities of the
                // features (ADR 006), each in its feature's DataAccess.
                glob($paths->backendDirectory().'/src/Features/*/DataAccess/Entities', GLOB_ONLYDIR) ?: [],
                $meter,
            );
        }
        $origins = $configuration->instanceOrigins();
        if ($origins instanceof InstanceOriginsFailure) {
            return self::invalidConfiguration($origins);
        }
        $http = HttpClient::forInstallation($configuration);
        if ($http instanceof ForInstallationFailure) {
            return self::invalidConfiguration($http);
        }
        $log = Log::open(
            clock: $clock,
            sink: null === $persistence ? null : new DatabaseLogSink($persistence),
            fallbackSink: new ErrorLogSink(),
            debug: $debug,
            retentionDays: $retentionDays,
        );
        if ($log instanceof OpenLogFailure) {
            error_log(sprintf('kcms Cannot open the log: %s.', $log->name));

            return OpenKernelFailure::RandomnessUnavailable;
        }
        $log->flushOnShutdown();

        return new self($paths, $environment, $documentRoot, $clock, $configuration, $log, $retentionDays, $performanceRetentionDays, $persistence, $origins, $http, $debug, $meter);
    }

    /**
     * Handles a request below /api/.
     */
    public function handleApi(): void
    {
        $this->serveApi(Request::fromGlobals(), self::send(...), start: RequestStart::fromServer($_SERVER));
    }

    /**
     * Serves a request below /api/ as handleApi() does, but with the
     * given request and sender. The tests call it directly.
     *
     * @param \Closure(Response, Request): void $send
     * @param null|RequestStart                 $start when the request started; now if null
     */
    public function serveApi(Request $request, \Closure $send, ?RequestStart $start = null): void
    {
        $this->serve($request, $this->respondToApi(...), $this->apiOperation(...), $send, $start);
    }

    /**
     * The response to a request below /api/, without sending it. The
     * integration tests call it directly.
     */
    public function respondToApi(Request $request): Response
    {
        $pause = $this->configuration->updatePause();
        if ($pause instanceof UpdatePauseFailure) {
            return $this->requestFailed($pause);
        }
        $retryAfter = $pause->retryAfter;
        if (null !== $retryAfter && $this->settleUpdate($pause)) {
            $retryAfter = null;
        }
        // The pause notice triggers the next update step (ADR 018,
        // ADR 033), so the tick stays available during the pause.
        if (null !== $retryAfter && SystemApiEntry::TICK_OPERATION !== OperationRegistry::operationId($request)) {
            return Problem::maintenance($retryAfter)->toResponse();
        }
        $installed = $this->installation()->isInstalled();
        if ($installed instanceof IsInstalledFailure) {
            return $this->requestFailed($installed);
        }
        if (null !== $retryAfter) {
            $system = $installed ? $this->system() : null;

            return null === $system ? Problem::maintenance($retryAfter)->toResponse() : $this->pauseRouter($system)->handle($request);
        }

        return $this->apiRouter($installed)->handle($request);
    }

    /**
     * Handles a request for a public page.
     */
    public function handlePublicPage(): void
    {
        $this->servePublicPage(Request::fromGlobals(), self::send(...), start: RequestStart::fromServer($_SERVER));
    }

    /**
     * Serves a request for a public page as handlePublicPage() does, but
     * with the given request and sender. The tests call it directly.
     *
     * @param \Closure(Response, Request): void $send
     * @param null|RequestStart                 $start when the request started; now if null
     */
    public function servePublicPage(Request $request, \Closure $send, ?RequestStart $start = null): void
    {
        $this->serve($request, $this->respondToPublicPage(...), static fn (): string => 'page', $send, $start);
    }

    /**
     * The response to a request for a public page: during an update pause
     * the notice page (ADR 018), which triggers the next update step.
     */
    public function respondToPublicPage(Request $request): Response
    {
        $pause = $this->configuration->updatePause();
        if ($pause instanceof UpdatePauseFailure) {
            return $this->requestFailed($pause);
        }
        if (null !== $pause->retryAfter && !$this->settleUpdate($pause)) {
            return new UpdateNoticePage()->render($pause->retryAfter);
        }

        return $this->publishedPage($request) ?? new PublicPlaceholderPage()->render($this->publicTitleName());
    }

    /**
     * Handles a request for a calendar feed below /feeds/ (ADR 038).
     */
    public function handleFeed(): void
    {
        $this->serveFeed(Request::fromGlobals(), self::send(...), start: RequestStart::fromServer($_SERVER));
    }

    /**
     * Serves a request for a calendar feed as handleFeed() does, but with
     * the given request and sender. The tests call it directly.
     *
     * @param \Closure(Response, Request): void $send
     * @param null|RequestStart                 $start when the request started; now if null
     */
    public function serveFeed(Request $request, \Closure $send, ?RequestStart $start = null): void
    {
        // One key for every feed: a personal feed's path carries its
        // token, which is never logged.
        $this->serve($request, $this->respondToFeed(...), static fn (): string => 'feed', $send, $start);
    }

    /**
     * The response to a request for a calendar feed: /feeds/events.ics with
     * the public events, or /feeds/<token>.ics with the events the token's
     * account may see. Calendar apps send no session, so the principal is
     * resolved here on every request, from the token through the Events
     * facade to the account and through the Access facade to its
     * principal (ADR 038). An unknown token answers 404, like an unknown
     * path; plain HTTP answers 403 except on the developer's own machine.
     * The token is never logged.
     */
    public function respondToFeed(Request $request): Response
    {
        if (!in_array($request->method, ['GET', 'HEAD'], true)) {
            return Problem::methodNotAllowed(['GET', 'HEAD'])->toResponse();
        }
        // A personal feed address carries its token, so it never travels
        // unencrypted outside local development (PRD 007).
        if ('https' !== $request->scheme && !$request->isLocalHost()) {
            return Problem::forbidden('Calendar feeds are only served over HTTPS.')->toResponse();
        }
        $pause = $this->configuration->updatePause();
        if ($pause instanceof UpdatePauseFailure) {
            return $this->requestFailed($pause);
        }
        if (null !== $pause->retryAfter) {
            return Problem::maintenance($pause->retryAfter)->toResponse();
        }
        $installed = $this->installation()->isInstalled();
        if ($installed instanceof IsInstalledFailure) {
            return $this->requestFailed($installed);
        }
        $events = $installed ? $this->events() : null;
        $access = $installed ? $this->access() : null;
        if (null === $events || null === $access || 1 !== preg_match('~^/feeds/([A-Za-z0-9_-]+)\.ics$~D', $request->path, $match)) {
            return self::feedNotFound();
        }
        $account = null;
        if ('events' !== $match[1]) {
            $account = $events->feedAccount($match[1]);
            if (FeedAccountFailure::UnknownToken === $account) {
                return self::feedNotFound();
            }
            if ($account instanceof FeedAccountFailure) {
                return $this->requestFailed($account);
            }
        }
        // The public feed shows what a visitor sees, a personal feed what
        // its account sees.
        $principal = null === $account ? $access->resolvePrincipal(null) : $access->accountPrincipal($account);
        if ($principal instanceof ResolvePrincipalFailure || $principal instanceof AccountPrincipalFailure) {
            return $this->requestFailed($principal);
        }
        $this->security()->authenticate($principal);
        $this->log->setActor($principal->user?->value);
        $feed = $events->feed();
        if ($feed instanceof FeedFailure) {
            return $this->requestFailed($feed);
        }

        return new Response(200, [['Content-Type', 'text/calendar; charset=utf-8'], ['Cache-Control', 'private']], $feed);
    }

    /**
     * Handles a request below /dav/: of a contacts or calendar app
     * (ADR 046), or of a device that opens the Dateiablage (ADR 052).
     */
    public function handleDav(): void
    {
        $this->serveDav(Request::fromGlobals(), self::send(...), start: RequestStart::fromServer($_SERVER));
    }

    /**
     * Serves a request below /dav/ as handleDav() does, but with the given
     * request and sender. The tests call it directly.
     *
     * @param \Closure(Response, Request): void $send
     * @param null|RequestStart                 $start when the request started; now if null
     */
    public function serveDav(Request $request, \Closure $send, ?RequestStart $start = null): void
    {
        $this->serve($request, $this->respondToDav(...), static fn (Request $request): string => self::isFilesRequest($request) ? 'dav:files' : 'dav', $send, $start);
    }

    /**
     * The response to a request of an app that syncs the contacts or the
     * calendar (ADR 046), or of one that opens the Dateiablage (ADR 052).
     * These apps send no session but the password of a device with every
     * request, so plain HTTP answers 403 except on the developer's own
     * machine. No cookie is read, so no Origin check is needed. OPTIONS
     * tells what the address offers and needs no login.
     *
     * An app deletes its copies when a collection is empty, so a failure
     * or an update pause answers 500 or 503, never an empty collection.
     * A removed device or a blocked account gets empty contacts and an
     * empty calendar on purpose. The files answer 401 instead, so apps
     * that sync folders keep their copies.
     */
    public function respondToDav(Request $request): Response
    {
        $isFilesRequest = self::isFilesRequest($request);
        if ('https' !== $request->scheme && !$request->isLocalHost()) {
            return Problem::forbidden($isFilesRequest ? 'Files are only served over HTTPS.' : 'Contacts and calendars are only served over HTTPS.')->toResponse();
        }
        $pause = $this->configuration->updatePause();
        if ($pause instanceof UpdatePauseFailure) {
            return $this->requestFailed($pause);
        }
        if (null !== $pause->retryAfter) {
            return Problem::maintenance($pause->retryAfter)->toResponse();
        }
        $installed = $this->installation()->isInstalled();
        if ($installed instanceof IsInstalledFailure) {
            return $this->requestFailed($installed);
        }
        if (!$installed) {
            return new Problem(503, 'Service Unavailable', 'The installation is not set up yet.')->toResponse();
        }
        if ('OPTIONS' === $request->method) {
            return $isFilesRequest ? DavTreeServer::options() : DavServer::options();
        }
        // The two details differ on purpose: they show whether the web
        // server passes the Authorization header on to PHP.
        $password = $request->basicPassword();
        if (null === $password) {
            return self::davUnauthorized('No device password was sent.');
        }
        // Without a configured database there is no facade: a finished
        // setup has lost its configuration, which is a failure like any
        // other, never an unknown password.
        $principal = $this->access()?->devicePrincipal($password) ?? DevicePrincipalFailure::DatabaseFailed;
        if (DevicePrincipalFailure::UnknownDevice === $principal) {
            return self::davUnauthorized('The device password is unknown.');
        }
        if ($principal instanceof DevicePrincipalFailure) {
            return $this->requestFailed($principal);
        }
        $this->security()->authenticate($principal);
        $this->log->setActor($principal->user?->value);
        if (!$isFilesRequest) {
            return $this->davResponse($request);
        }

        return $principal->isAnonymous()
            ? self::davUnauthorized('The device was removed or its account is blocked.')
            : $this->davFilesResponse($request);
    }

    /**
     * Handles a request for delivered content below /content/ (ADR 041).
     */
    public function handleContent(): void
    {
        $this->serveContent(Request::fromGlobals(), self::send(...), start: RequestStart::fromServer($_SERVER));
    }

    /**
     * Serves a request below /content/ as handleContent() does, but with
     * the given request and sender. The tests call it directly.
     *
     * @param \Closure(Response, Request): void $send
     * @param null|list<ContentEntry>           $entries the entries to route to; null for those of the features
     * @param null|RequestStart                 $start   when the request started; now if null
     */
    public function serveContent(Request $request, \Closure $send, ?array $entries = null, ?RequestStart $start = null): void
    {
        $this->serve(
            $request,
            fn (Request $request): Response => $this->respondToContent($request, $entries),
            fn (Request $request): string => $this->contentOperation($request, $entries),
            $send,
            $start,
        );
    }

    /**
     * The response to a request below /content/: only GET and HEAD. The
     * style sheet of the colour theme answers in every state of the
     * installation, because every page links it (ADR 041). All else: 503
     * during the update pause and until the setup is finished, then the
     * principal from the session cookie as for /api/, then the entry of
     * the path's prefix (ADR 041). GET and HEAD change nothing, so no
     * Origin check is needed. Anonymous callers reach the entry too; its
     * facade answers what they may not see. A HEAD response has the
     * headers of the GET response and no body.
     *
     * @param null|list<ContentEntry> $entries the entries to route to; null for those of the features.
     *                                         The integration tests pass their own.
     */
    public function respondToContent(Request $request, ?array $entries = null): Response
    {
        $response = ContentRouter::withContentHeaders($this->contentResponse($request, $entries));

        return 'HEAD' === $request->method ? new Response($response->status, $response->headers) : $response;
    }

    public function clock(): Clock
    {
        return $this->clock;
    }

    public function configuration(): InstallationConfiguration
    {
        return $this->configuration;
    }

    public function log(): Log
    {
        return $this->log;
    }

    /**
     * The database handle, or null while no database is configured.
     */
    public function persistence(): ?Persistence
    {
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
     * The renderer of text templates (ADR 028), such as the bodies of
     * mails. Templates lie in backend/src; compiled ones in cache/latte of
     * the data directory.
     */
    public function textRenderer(): TextRenderer
    {
        return new TextRenderer(
            $this->paths->cacheDirectory().'/latte',
            $this->paths->backendDirectory().'/src',
            $this->log()->channel('rendering'),
        );
    }

    /**
     * The renderer of HTML templates (ADR 028), such as the public pages,
     * with the directories of textRenderer().
     */
    public function htmlRenderer(): HtmlRenderer
    {
        return new HtmlRenderer(
            $this->paths->cacheDirectory().'/latte',
            $this->paths->backendDirectory().'/src',
            $this->log()->channel('rendering'),
        );
    }

    /**
     * The mail settings in config/mail.php (ADR 031).
     */
    public function mailSettings(): MailSettingsStore
    {
        return $this->mailSettings ??= new MailSettingsStore(
            new ConfigurationStore($this->paths->configDirectory()),
            $this->paths,
            $this->log()->channel('mail'),
            $this->environment,
        );
    }

    /**
     * The mailer (ADR 031), or null while no database is configured,
     * which its send log needs.
     */
    public function mailer(): ?Mailer
    {
        if (!$this->mailerResolved) {
            $persistence = $this->persistence();
            $association = $this->association();
            $this->mailer = null === $persistence || null === $association ? null : Mailer::forInstallation(
                $this->mailSettings(),
                $this->textRenderer(),
                new AssociationSenderIdentity($association, $this->log()->channel('mail')),
                $persistence,
                $this->clock(),
                $this->log()->channel('mail'),
                $this->logRetentionDays,
            );
            $this->mailerResolved = true;
        }

        return $this->mailer;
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
            $mailer = $this->mailer();
            $this->access = null === $persistence || null === $members || null === $semesters || null === $mailer ? null : new AccessFacade(
                $persistence,
                $this->clock(),
                $this->security(),
                $this->log()->channel('access'),
                $this->configuration(),
                $mailer,
                $this->permissions(),
                $this->alwaysGrantedPermissions(),
                // Lazy: building System needs the scheduler, whose jobs need this facade.
                new WorkerParallelRequestLimit($this->lazySystem()),
                [new MemberPermissionSource($members, $semesters, $this->clock())],
                [new ArchivedPositionLock($semesters)],
                new MembersMemberLink($members),
            );
            $this->accessResolved = true;
        }

        return $this->access;
    }

    /**
     * Runs due scheduled work for the cron script (ADR 033), with the same
     * lock and budget as the request triggers, and writes the log.
     *
     * @return int the exit code: 0, or 1 if the run failed
     */
    public function runCron(): int
    {
        $log = $this->log;

        try {
            return $this->guard(
                function () use ($log): int {
                    $installed = $this->installation()->isInstalled();
                    if ($installed instanceof IsInstalledFailure) {
                        $log->channel('scheduler')->critical('Cron run failed', ['failure' => $installed]);

                        return 1;
                    }
                    if (!$installed) {
                        return 0;
                    }
                    $pause = $this->configuration->updatePause();
                    if ($pause instanceof UpdatePauseFailure) {
                        $log->channel('scheduler')->critical('Cron run failed', ['failure' => $pause]);

                        return 1;
                    }
                    $this->settleUpdate($pause);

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
     * The Association facade, or null while no database is configured. It
     * writes the instance's origins to the installation configuration.
     */
    public function association(): ?AssociationFacade
    {
        return null === $this->persistence() ? null : $this->associationFacade();
    }

    /**
     * The Kartellverband facade, or null while no database is configured.
     */
    public function kartellverband(): ?KartellverbandFacade
    {
        $persistence = $this->persistence();

        return null === $persistence ? null : $this->kartellverband ??= new KartellverbandFacade($persistence, $this->security(), $this->log()->channel('kartellverband'));
    }

    /**
     * The Organizations facade, or null while no database is configured.
     * It asks the Chargieren feature whether an organization is a host, and
     * the Affiliations feature whether a member belongs to it.
     */
    public function organizations(): ?OrganizationsFacade
    {
        $persistence = $this->persistence();

        return null === $persistence ? null : $this->organizations ??= new OrganizationsFacade(
            $persistence,
            $this->clock(),
            $this->security(),
            $this->log()->channel('organizations'),
            new AnyOrganizationReferences([
                // Lazy: building Chargieren and Affiliations needs this facade for their directories.
                new ChargierenOrganizationReferences($this->lazyChargieren(), $this->security()),
                new AffiliationsOrganizationReferences($this->lazyAffiliations(), $this->security()),
            ]),
        );
    }

    /**
     * The Chargieren facade, or null while no database is configured. It
     * gets the names of the participants from the Members feature and those
     * of the hosts from the Organizations feature.
     */
    public function chargieren(): ?ChargierenFacade
    {
        $persistence = $this->persistence();
        $members = $this->members();
        $organizations = $this->organizations();

        return null === $persistence || null === $members || null === $organizations ? null : $this->chargieren ??= new ChargierenFacade(
            $persistence,
            $this->clock(),
            $this->security(),
            $this->log()->channel('chargieren'),
            new MembersChargierenDirectory($members, $this->security()),
            new OrganizationsHostDirectory($organizations, $this->security()),
        );
    }

    /**
     * The Bierfamilie facade, or null while no database is configured. It
     * gets member names from the Members feature.
     */
    public function bierfamilie(): ?BierfamilieFacade
    {
        $persistence = $this->persistence();
        $members = $this->members();

        return null === $persistence || null === $members ? null : $this->bierfamilie ??= new BierfamilieFacade(
            $persistence,
            $this->security(),
            $this->log()->channel('bierfamilie'),
            new MembersBierfamilieDirectory($members, $this->security()),
        );
    }

    /**
     * The Affiliations facade, or null while no database is configured. It
     * asks the Members feature whether a member exists and for the names of
     * members, and gets the names and colours of the organizations from the
     * Organizations feature.
     */
    public function affiliations(): ?AffiliationsFacade
    {
        $persistence = $this->persistence();
        $members = $this->members();
        $organizations = $this->organizations();

        return null === $persistence || null === $members || null === $organizations ? null : $this->affiliations ??= new AffiliationsFacade(
            $persistence,
            $this->security(),
            $this->log()->channel('affiliations'),
            new MembersAffiliationsDirectory($members, $this->security()),
            new OrganizationsAffiliationsDirectory($organizations, $this->security()),
        );
    }

    /**
     * The Birthdays facade, or null while no database is configured. It
     * gets the days of birth from the Members feature.
     */
    public function birthdays(): ?BirthdaysFacade
    {
        $members = $this->members();

        return null === $members ? null : new BirthdaysFacade(new MembersBirthdaysDirectory($members));
    }

    /**
     * The Notfallkontakte facade, or null while no database is configured.
     * It asks the Members feature whether a member exists.
     */
    public function notfallkontakte(): ?NotfallkontakteFacade
    {
        $persistence = $this->persistence();
        $members = $this->members();

        return null === $persistence || null === $members ? null : $this->notfallkontakte ??= new NotfallkontakteFacade(
            $persistence,
            $this->security(),
            $this->log()->channel('notfallkontakte'),
            new MembersNotfallkontakteDirectory($members),
        );
    }

    /**
     * The DistributionLists facade, or null while no database is
     * configured. It gets the current members and the statuses from the
     * Members feature, and who holds which position from Semesters.
     */
    public function distributionLists(): ?DistributionListsFacade
    {
        $persistence = $this->persistence();
        $members = $this->members();
        $semesters = $this->semesters();

        return null === $persistence || null === $members || null === $semesters ? null : $this->distributionLists ??= new DistributionListsFacade(
            $persistence,
            $this->security(),
            $this->log()->channel('distribution-lists'),
            new MembersDistributionListFacts($members, $semesters, $this->security(), $this->clock()),
        );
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
            [new KartellverbandMemberFields($this->kartellverband ??= new KartellverbandFacade($persistence, $this->security(), $this->log()->channel('kartellverband')), $this->security())],
            // Lazy: building Access needs this facade for its permission source.
            new AccessAccountDirectory($this->lazyAccess()),
            $this->paths->storageDirectory().'/core/members',
            [
                // Lazy: building Bierfamilie and Notfallkontakte needs this facade for their member directories.
                new BierfamilieMemberDeletion($this->lazyBierfamilie(), $this->security()),
                new NotfallkontakteMemberDeletion($this->lazyNotfallkontakte(), $this->security()),
                // Lazy for the same reason.
                new ChargierenMemberDeletion($this->lazyChargieren(), $this->security()),
                new AffiliationsMemberDeletion($this->lazyAffiliations(), $this->security()),
                new DistributionListsMemberDeletion($this->lazyDistributionLists(), $this->security()),
            ],
            [
                // Lazy: building Files needs this facade for its person names and groups.
                new FilesStatusDeletion($this->lazyFiles(), $this->security()),
                // Lazy: building DistributionLists needs this facade for the members and statuses.
                new DistributionListsStatusDeletion($this->lazyDistributionLists(), $this->security()),
            ],
            // Lazy: building Bierfamilie needs this facade for its member directory.
            new BierfamilieContactRelations($this->lazyBierfamilie()),
        );
    }

    /**
     * The Registration facade, or null while no database is configured.
     * It creates accounts and members through the Access and Members
     * facades, which check their own permissions, and invites the new
     * accounts through Access.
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
            new AccessRegistrationInvitations($access, $this->security(), $this->log()->channel('registration')),
        );
    }

    /**
     * The Circulars facade, or null while no database is configured. It
     * reads members, the Verteiler, and the writer through the Members,
     * DistributionLists, and Access facades and sends through the mailer.
     */
    public function circulars(): ?CircularsFacade
    {
        $access = $this->access();
        $members = $this->members();
        $distributionLists = $this->distributionLists();

        return null === $access || null === $members || null === $distributionLists ? null : $this->circulars ??= new CircularsFacade(
            $this->security(),
            new MembersCircularAudience($members, $access, $distributionLists, $this->security()),
            new MembersCircularSender($members, $access),
            $this->mailer(),
            $this->log()->channel('circulars'),
            UploadLimit::current(),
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
            $this->clock(),
        );
    }

    /**
     * The Events facade, or null while no database is configured.
     */
    public function events(): ?EventsFacade
    {
        $persistence = $this->persistence();

        $semesters = $this->semesters();

        return null === $persistence || null === $semesters ? null : $this->events ??= new EventsFacade(
            $persistence,
            $this->clock(),
            $this->security(),
            $this->log()->channel('events'),
            new SemestersSemesterCalendar($semesters, $this->security()),
            // Lazy: building Photos needs this facade for its events.
            [new PhotosEventDeletion($this->lazyPhotos(), $this->security())],
            // Lazy: only the feeds and the calendar on devices need it.
            new ChargierenFeedEntries($this->lazyChargieren()),
        );
    }

    /**
     * The Activity facade, or null while no database is configured. It
     * reads the log through the reader of the log table (ADR 035) and the
     * names of the users who caused entries through the Access facade.
     */
    public function activity(): ?ActivityFacade
    {
        $persistence = $this->persistence();
        $access = $this->access();

        return null === $persistence || null === $access ? null : $this->activity ??= new ActivityFacade(
            new DatabaseLogReader($persistence),
            $this->security(),
            $this->log()->channel('activity'),
            new AccessActivityUserNames($access),
            $this->clock,
        );
    }

    /**
     * The Files facade, the Dateiablage, or null while no database is
     * configured. It keeps the bytes of its files in persistent storage
     * (ADR 040), gets the names of the people who changed them from
     * the Members and Access features, and the groups it grants from the
     * Semesters and Members features.
     */
    public function files(): ?FilesFacade
    {
        $persistence = $this->persistence();
        $members = $this->members();
        $access = $this->access();
        $semesters = $this->semesters();

        return null === $persistence || null === $members || null === $access || null === $semesters ? null : $this->files ??= new FilesFacade(
            $persistence,
            $this->clock(),
            $this->security(),
            $this->log()->channel('files'),
            $this->paths->storageDirectory().'/core/files',
            new FilesPersonNames($members, $access, $this->log()->channel('files')),
            new FilesMaintenanceLock(),
            new SemestersMembersGroupDirectory($semesters, $members),
        );
    }

    /**
     * The Photos facade, the albums of events, or null while no database
     * is configured. It keeps the files of its photos in persistent
     * storage (ADR 048), sees events through the Events facade, and gets
     * the names of uploaders like the Dateiablage.
     */
    public function photos(): ?PhotosFacade
    {
        $persistence = $this->persistence();
        $events = $this->events();
        $members = $this->members();
        $access = $this->access();

        return null === $persistence || null === $events || null === $members || null === $access ? null : $this->photos ??= new PhotosFacade(
            $persistence,
            $this->clock(),
            $this->security(),
            $this->log()->channel('photos'),
            $this->paths->storageDirectory().'/core/photos',
            new EventsPhotoDirectory($events),
            new PhotosPersonNames(new FilesPersonNames($members, $access, $this->log()->channel('photos'))),
        );
    }

    /**
     * The Website facade, the public pages, or null while no database is
     * configured. It sees events through the Events facade (ADR 023).
     */
    public function website(): ?WebsiteFacade
    {
        $persistence = $this->persistence();
        $events = $this->events();
        $mailer = $this->mailer();

        return null === $persistence || null === $events || null === $mailer ? null : $this->website ??= new WebsiteFacade(
            $persistence,
            $this->clock(),
            $this->security(),
            $this->log()->channel('website'),
            $this->paths->storageDirectory().'/core/website',
            new WebsiteUpcomingEvents($events, $this->clock(), $this->log()->channel('website')),
            $mailer,
        );
    }

    /**
     * The Omnisearch facade, the global search, or null while no database
     * is configured. Its sources search through the Members, Semesters,
     * and Files facades, which check their own permissions (ADR 043).
     */
    public function omnisearch(): ?OmnisearchFacade
    {
        $members = $this->members();
        $semesters = $this->semesters();
        $files = $this->files();

        return null === $members || null === $semesters || null === $files ? null : new OmnisearchFacade($this->security(), [
            new MembersSearchSource($members),
            new SemestersSearchSource($semesters),
            new AssignmentsSearchSource($semesters, $this->security()),
            new FilesSearchSource($files),
        ]);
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
                $this->security(),
                $this->clock(),
                $this->log()->channel('packages'),
                $this->configuration(),
                $this->documentRoot(),
                $this->http,
                // Lazy: the scheduler is built with the jobs of this facade.
                $this->scheduler(...),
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
     *
     * @param bool $installed whether the setup is finished
     */
    public function apiRouter(bool $installed): ApiRouter
    {
        return new ApiRouter(
            $this->operations($installed),
            new OriginCheck($this->instanceOrigins),
            new HealthCheck($this->persistence()),
            new SessionAuthenticator($installed ? $this->access() : null, $this->security(), $this->log()),
            $this->log()->channel('http'),
        );
    }

    /**
     * The answer of the Website feature (ADR 021), or null while the
     * placeholder stands in: before the setup is finished, and at "/"
     * until a homepage is published.
     */
    private function publishedPage(Request $request): ?Response
    {
        $website = $this->website();
        if (null === $website) {
            return null;
        }
        $installed = $this->installation()->isInstalled();
        if ($installed instanceof IsInstalledFailure) {
            return $this->requestFailed($installed);
        }
        if (!$installed) {
            return null;
        }
        $unauthenticated = new SessionAuthenticator($this->access(), $this->security(), $this->log())->authenticate($request);
        if (null !== $unauthenticated) {
            return $this->requestFailed($unauthenticated);
        }

        return new WebsiteHtmlEntry(
            $website,
            $this->security(),
            $this->htmlRenderer(),
            new MarkdownRenderer(),
            $this->log()->channel('website'),
            $this->publicTitleName(),
            $this->mainAddress(),
            new OriginCheck($this->instanceOrigins),
        )->respond($request);
    }

    /**
     * The Association facade, also while no database is configured: the
     * colour theme does not use it.
     */
    private function associationFacade(): AssociationFacade
    {
        return $this->association ??= new AssociationFacade(
            $this->persistence(),
            $this->configuration(),
            $this->clock(),
            $this->security(),
            $this->log()->channel('association'),
            $this->paths->storageDirectory().'/core/association',
        );
    }

    /**
     * The association's name for the title of the public page, or null
     * before setup, while none is set, or when it cannot be read; the
     * Association feature logs a database failure.
     */
    private function publicTitleName(): ?string
    {
        $name = $this->association()?->name();

        return null === $name || $name instanceof NameFailure ? null : $name->name;
    }

    /**
     * The main address of the installation (ADR 030), such as
     * "https://verein.example", or null while none is set. The addresses
     * were checked when the kernel was built.
     */
    private function mainAddress(): ?string
    {
        return isset($this->instanceOrigins[0]) ? rtrim($this->instanceOrigins[0], '/') : null;
    }

    /**
     * Settles an update whose new code is active (ADR 017), if the pause
     * names one: this request runs on the new code, so it runs the smoke
     * test, which completes the update or rolls it back.
     *
     * @return bool whether the pause has ended with the new code active
     */
    private function settleUpdate(UpdatePause $pause): bool
    {
        $updateId = $pause->verifying;
        $packages = null === $updateId ? null : $this->packages();
        if (null === $updateId || null === $packages) {
            return false;
        }

        // The smoke test dispatches an API operation, which authenticates
        // its own principal; a kernel of its own keeps this request's
        // Security unset for the request that follows.
        return $packages->settleUpdate($updateId, new UpdateSmokeTest(
            fn (): OpenKernelFailure|self => self::open($this->paths, $this->environment, $this->documentRoot),
            $this->guard(...),
            $this->log->channel('packages'),
        ));
    }

    /**
     * The System facade, or null while no database is configured. Only
     * a finished setup routes it.
     */
    private function system(): ?SystemFacade
    {
        $persistence = $this->persistence();
        $scheduler = $this->scheduler();
        $mailer = $this->mailer();

        return null === $persistence || null === $scheduler || null === $mailer ? null : new SystemFacade(
            $scheduler,
            $this->security(),
            $this->paths,
            $this->mailSettings(),
            $mailer,
            // Lazy: the tick during an update pause never needs Access.
            new AccessCallerContact($this->lazyAccess()),
            $this->log()->channel('system'),
            new DatabasePerformanceStore($persistence, $this->performanceRetentionDays),
            new DatabaseLogReader($persistence),
            new ConfigurationStore($this->paths->configDirectory()),
            $this->budget(...),
            // The correlation ID leads to the technical log, which the
            // Activity feature guards (ADR 045).
            fn (): bool => $this->security()->principal()->holds(ActivityPermission::ReadLog),
        );
    }

    /**
     * Logs why the request cannot be answered and answers it with 500
     * without details, as the crash handler does.
     */
    private function requestFailed(Failure $failure): Response
    {
        $this->log->channel('kernel')->critical('Request failed', ['failure' => $failure]);

        return Problem::internalError()->toResponse();
    }

    /**
     * Every registered permission: the cases of each feature's permission
     * enum (ADR 027).
     *
     * @return list<Permission>
     */
    private function permissions(): array
    {
        return [...AccessPermission::cases(), ...ActivityPermission::cases(), ...AffiliationsPermission::cases(), ...AssociationPermission::cases(), ...BierfamiliePermission::cases(), ...ChargierenPermission::cases(), ...CircularsPermission::cases(), ...DistributionListsPermission::cases(), ...EventsPermission::cases(), ...FilesPermission::cases(), ...KartellverbandPermission::cases(), ...MembersPermission::cases(), ...NotfallkontaktePermission::cases(), ...OrganizationsPermission::cases(), ...PackagesPermission::cases(), ...WebsitePermission::cases(), ...PhotosPermission::cases(), ...RegistrationPermission::cases(), ...SemestersPermission::cases(), ...SystemPermission::cases()];
    }

    /**
     * The registered permissions every principal holds (ADR 027).
     *
     * @return list<Permission>
     */
    private function alwaysGrantedPermissions(): array
    {
        return [...AccessPermission::alwaysGranted(), ...DistributionListsPermission::alwaysGranted(), ...EventsPermission::alwaysGranted(), ...NotfallkontaktePermission::alwaysGranted(), ...RegistrationPermission::alwaysGranted()];
    }

    /**
     * The jobs of the features (ADR 033). The scheduler adds its own
     * expiry job. The performance check of the System feature (ADR 045)
     * judges the aggregates against the budgets of the operation keys
     * and reads the request log entries.
     *
     * @return list<Job>
     */
    private function jobs(): array
    {
        $persistence = $this->persistence();
        $system = [];
        if (null !== $persistence) {
            $performance = new DatabasePerformanceStore($persistence, $this->performanceRetentionDays);
            $system = SystemFacade::jobs(
                $performance,
                $performance,
                new DatabaseLogReader($persistence),
                $this->budget(...),
                $this->clock,
                $this->log()->channel('performance'),
            );
        }

        return [...$this->packages()?->jobs() ?? [], ...$this->files()?->jobs() ?? [], ...$system];
    }

    /**
     * The expiring tables of the core modules and features, whose expired
     * rows the expiry job deletes (ADR 033): the log (ADR 035), the mail
     * send log (ADR 031), sessions and login throttling records (ADR 030),
     * the activity log of the Dateiablage (ADR 040), and the counted
     * messages of the contact form (ADR 023).
     *
     * @return list<ExpiringTable>
     */
    private function expiringTables(): array
    {
        return [
            new ExpiringTable(DatabaseLogSink::TABLE),
            new ExpiringTable(Mailer::SEND_LOG_TABLE),
            new ExpiringTable(DatabasePerformanceStore::HOURLY_TABLE),
            new ExpiringTable(DatabasePerformanceStore::PEAK_TABLE),
            ...AccessFacade::expiringTables(),
            ...FilesFacade::expiringTables(),
            ...WebsiteFacade::expiringTables(),
        ];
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
     * The System facade, created on first use: building it needs the
     * scheduler with the jobs of Files, which needs Access.
     */
    private function lazySystem(): SystemFacade
    {
        return new \ReflectionClass(SystemFacade::class)->newLazyProxy(
            fn (): SystemFacade => $this->system() ?? throw new Unrecoverable('the System facade exists whenever the Access facade does: both need only the database'),
        );
    }

    /**
     * The Bierfamilie facade, created on first use: building it needs the
     * Members facade, which needs it.
     */
    private function lazyBierfamilie(): BierfamilieFacade
    {
        return new \ReflectionClass(BierfamilieFacade::class)->newLazyProxy(
            fn (): BierfamilieFacade => $this->bierfamilie() ?? throw new Unrecoverable('the Bierfamilie facade exists whenever the Members facade does: both need only the database'),
        );
    }

    /**
     * The Chargieren facade, created on first use: building it needs the
     * Members and Organizations facades, which need it.
     */
    private function lazyChargieren(): ChargierenFacade
    {
        return new \ReflectionClass(ChargierenFacade::class)->newLazyProxy(
            fn (): ChargierenFacade => $this->chargieren() ?? throw new Unrecoverable('the Chargieren facade exists whenever the Members and Organizations facades do: all need only the database'),
        );
    }

    /**
     * The Affiliations facade, created on first use: building it needs the
     * Members and Organizations facades, which need it.
     */
    private function lazyAffiliations(): AffiliationsFacade
    {
        return new \ReflectionClass(AffiliationsFacade::class)->newLazyProxy(
            fn (): AffiliationsFacade => $this->affiliations() ?? throw new Unrecoverable('the Affiliations facade exists whenever the Members and Organizations facades do: all need only the database'),
        );
    }

    /**
     * The Files facade, created on first use: building it needs the
     * Members facade, which needs it.
     */
    private function lazyFiles(): FilesFacade
    {
        return new \ReflectionClass(FilesFacade::class)->newLazyProxy(
            fn (): FilesFacade => $this->files() ?? throw new Unrecoverable('the Files facade exists whenever the Members facade does: both need only the database'),
        );
    }

    /**
     * The Photos facade, created on first use: building it needs the
     * Events facade, which needs it.
     */
    private function lazyPhotos(): PhotosFacade
    {
        return new \ReflectionClass(PhotosFacade::class)->newLazyProxy(
            fn (): PhotosFacade => $this->photos() ?? throw new Unrecoverable('the Photos facade exists whenever the Events facade does: both need only the database'),
        );
    }

    /**
     * The Notfallkontakte facade, created on first use: building it needs
     * the Members facade, which needs it.
     */
    private function lazyNotfallkontakte(): NotfallkontakteFacade
    {
        return new \ReflectionClass(NotfallkontakteFacade::class)->newLazyProxy(
            fn (): NotfallkontakteFacade => $this->notfallkontakte() ?? throw new Unrecoverable('the Notfallkontakte facade exists whenever the Members facade does: both need only the database'),
        );
    }

    /**
     * The DistributionLists facade, created on first use: building it
     * needs the Members facade, which needs it.
     */
    private function lazyDistributionLists(): DistributionListsFacade
    {
        return new \ReflectionClass(DistributionListsFacade::class)->newLazyProxy(
            fn (): DistributionListsFacade => $this->distributionLists() ?? throw new Unrecoverable('the DistributionLists facade exists whenever the Members facade does: both need only the database'),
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
            new OriginCheck($this->instanceOrigins),
            new HealthCheck($this->persistence()),
            new SessionAuthenticator(null, $this->security(), $this->log()),
            $this->log()->channel('http'),
        );
    }

    /**
     * @param null|list<ContentEntry> $entries
     */
    private function contentResponse(Request $request, ?array $entries): Response
    {
        if (!in_array($request->method, ['GET', 'HEAD'], true)) {
            return Problem::methodNotAllowed(['GET', 'HEAD'])->toResponse();
        }
        $appearance = new ContentRouter([new AppearanceContentEntry($this->associationFacade())]);
        if (null !== $appearance->registeredPrefix($request->path)) {
            return $appearance->route($request);
        }
        $pause = $this->configuration->updatePause();
        if ($pause instanceof UpdatePauseFailure) {
            return $this->requestFailed($pause);
        }
        if (null !== $pause->retryAfter) {
            return Problem::maintenance($pause->retryAfter)->toResponse();
        }
        $installed = $this->installation()->isInstalled();
        if ($installed instanceof IsInstalledFailure) {
            return $this->requestFailed($installed);
        }
        if (!$installed) {
            return new Problem(503, 'Service Unavailable', 'The installation is not set up yet.')->toResponse();
        }
        // A prefix registered twice is a bug: the router throws before
        // anything is delivered.
        $router = new ContentRouter($entries ?? $this->contentEntries());
        $unauthenticated = new SessionAuthenticator($this->access(), $this->security(), $this->log())->authenticate($request);
        if (null !== $unauthenticated) {
            return $this->requestFailed($unauthenticated);
        }
        $response = $router->route($request);

        // Only the Dateiablage holds files of any size; the other entries
        // send photos, images, and exports, which stay unlimited.
        return FilesContentEntry::PREFIX === $router->registeredPrefix($request->path)
            ? $this->transferLimit()->admit($request, $response, static fn (): Response => new DownloadsBusyPage()->render())
            : $response;
    }

    /**
     * The limit of the large files sent at once (ADR 041). serve() frees
     * the slot of the request once the response is sent.
     */
    private function transferLimit(): TransferLimit
    {
        return $this->transferLimit ??= new TransferLimit(
            fn (): TransferSlots => new TransferSlots($this->paths->cacheDirectory().'/transfers', $this->lazySystem()->fileTransfers()),
            $this->log()->channel('http'),
        );
    }

    /**
     * The content entries of the features (ADR 041), each created with its
     * facade: the log export of the Activity feature, the files of the
     * Dateiablage, the photos, the association's favicon, and the style
     * sheet and images of the public pages. The colour theme has its own
     * router, which answers before the installed check; this one is built
     * after it.
     *
     * @return list<ContentEntry>
     */
    private function contentEntries(): array
    {
        // Answered before the router is built; listed so that the request
        // log knows its prefix and no other entry can take it.
        $entries = [new AppearanceContentEntry($this->associationFacade())];
        $activity = $this->activity();
        if (null !== $activity) {
            $entries[] = new ActivityContentEntry($activity);
        }
        $files = $this->files();
        if (null !== $files) {
            $entries[] = new FilesContentEntry($files);
        }
        $photos = $this->photos();
        if (null !== $photos) {
            $entries[] = new PhotosContentEntry($photos);
        }
        $association = $this->association();
        if (null !== $association) {
            $entries[] = new AssociationContentEntry($association);
        }
        $entries[] = new WebsiteContentEntry($this->website());

        return $entries;
    }

    /**
     * The answer to an app whose principal is authenticated. Without a
     * configured database it is a failure, because an app deletes its
     * copies when it takes a collection for empty.
     */
    private function davResponse(Request $request): Response
    {
        $members = $this->members();
        if (null === $members) {
            return $this->requestFailed(ContactsUnavailable::DatabaseFailed);
        }
        $events = $this->events();
        if (null === $events) {
            return $this->requestFailed(CalendarFailure::DatabaseFailed);
        }
        $associationName = $this->publicTitleName();
        // Without a main address, cards link to no profile.
        $origin = $this->mainAddress();

        return new DavServer($associationName, [
            new ContactsCollection($members, $associationName, null === $origin ? null : $origin.'/app/profile/'),
            new CalendarCollection($events, $associationName),
        ])->respond($request);
    }

    /**
     * The answer to a device that opens the Dateiablage, whose principal is
     * authenticated.
     */
    private function davFilesResponse(Request $request): Response
    {
        $files = $this->files();
        if (null === $files) {
            return $this->requestFailed(EntryAtRefused::DatabaseFailed);
        }

        return $this->transferLimit()->admit(
            $request,
            new DavTreeServer(FilesTree::PATH, new FilesTree($files))->respond($request),
            static fn (): Response => new Problem(503, 'Service Unavailable', 'Other downloads are running. Try again shortly.', headers: ['Retry-After' => '5'])->toResponse(),
        );
    }

    /**
     * Whether the request is for the Dateiablage at /dav/files or anything
     * below it.
     */
    private static function isFilesRequest(Request $request): bool
    {
        return str_starts_with($request->path.'/', FilesTree::PATH);
    }

    /**
     * A 401 that makes the apps below /dav/ ask for the username and the
     * device password (RFC 7617).
     */
    private static function davUnauthorized(string $detail): Response
    {
        return Problem::unauthorized($detail)->toResponse()->withHeader('WWW-Authenticate', 'Basic realm="KCMS", charset="UTF-8"');
    }

    private static function feedNotFound(): Response
    {
        return new Response(404, [['Content-Type', 'text/plain; charset=utf-8']], "Not found.\n");
    }

    /**
     * Writes an invalid configuration to the PHP error log: there is no
     * log of the request yet.
     */
    #[\NoDiscard]
    private static function invalidConfiguration(Failure&\UnitEnum $failure): OpenKernelFailure
    {
        error_log(sprintf('kcms Invalid installation configuration: %s::%s.', $failure::class, $failure->name));

        return OpenKernelFailure::ConfigurationInvalid;
    }

    private function operations(bool $installed): OperationRegistry
    {
        $registry = $this->operationRegistries[(int) $installed] ?? null;
        if (null === $registry) {
            $registry = new OperationRegistry();
            foreach ($this->apiEntries($installed) as $entry) {
                $registry->registerRoutes($entry);
            }
            $this->operationRegistries[(int) $installed] = $registry;
        }

        return $registry;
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
        $association = $installed ? $this->association() : null;
        if (null !== $association) {
            $entries[] = new AssociationApiEntry($association);
        }
        $members = $installed ? $this->members() : null;
        if (null !== $members) {
            $entries[] = new MembersApiEntry($members);
        }
        $kartellverband = $installed ? $this->kartellverband() : null;
        if (null !== $kartellverband) {
            $entries[] = new KartellverbandApiEntry($kartellverband);
        }
        $organizations = $installed ? $this->organizations() : null;
        if (null !== $organizations) {
            $entries[] = new OrganizationsApiEntry($organizations);
        }
        $chargieren = $installed ? $this->chargieren() : null;
        if (null !== $chargieren) {
            $entries[] = new ChargierenApiEntry($chargieren);
        }
        $bierfamilie = $installed ? $this->bierfamilie() : null;
        if (null !== $bierfamilie) {
            $entries[] = new BierfamilieApiEntry($bierfamilie);
        }
        $affiliations = $installed ? $this->affiliations() : null;
        if (null !== $affiliations) {
            $entries[] = new AffiliationsApiEntry($affiliations);
        }
        $birthdays = $installed ? $this->birthdays() : null;
        if (null !== $birthdays) {
            $entries[] = new BirthdaysApiEntry($birthdays);
        }
        $notfallkontakte = $installed ? $this->notfallkontakte() : null;
        if (null !== $notfallkontakte) {
            $entries[] = new NotfallkontakteApiEntry($notfallkontakte);
        }
        $distributionLists = $installed ? $this->distributionLists() : null;
        if (null !== $distributionLists) {
            $entries[] = new DistributionListsApiEntry($distributionLists);
        }
        $semesters = $installed ? $this->semesters() : null;
        if (null !== $semesters) {
            $entries[] = new SemestersApiEntry($semesters);
        }
        $registration = $installed ? $this->registration() : null;
        if (null !== $registration) {
            $entries[] = new RegistrationApiEntry($registration);
        }
        $events = $installed ? $this->events() : null;
        if (null !== $events) {
            $entries[] = new EventsApiEntry($events);
        }
        $activity = $installed ? $this->activity() : null;
        if (null !== $activity) {
            $entries[] = new ActivityApiEntry($activity);
        }
        $circulars = $installed ? $this->circulars() : null;
        if (null !== $circulars) {
            $entries[] = new CircularsApiEntry($circulars);
        }
        $files = $installed ? $this->files() : null;
        if (null !== $files) {
            $entries[] = new FilesApiEntry($files);
        }
        $photos = $installed ? $this->photos() : null;
        if (null !== $photos) {
            $entries[] = new PhotosApiEntry($photos);
        }
        $website = $installed ? $this->website() : null;
        if (null !== $website) {
            $entries[] = new WebsiteApiEntry($website);
        }
        $omnisearch = $installed ? $this->omnisearch() : null;
        if (null !== $omnisearch) {
            $entries[] = new OmnisearchApiEntry($omnisearch);
        }

        return $entries;
    }

    /**
     * Measures the request from its start (ADR 045), runs the handler,
     * sends its response, frees its transfer slot, runs due scheduled work if the runtime can
     * finish the response first, then writes the request log entry with
     * the figures and the log after the response has reached the client,
     * and adds the figures to the hourly aggregates last. The entry is a
     * warning when the request took longer than the budget of its
     * operation. The measurement ends before the response is sent, so
     * due work, the log flush, and the aggregate are not part of it. A
     * crash of the handler is logged and answered with a 500 problem
     * without details.
     *
     * @param \Closure(Request): Response       $handler
     * @param \Closure(Request): string         $operation the request's operation key for the request log entry
     * @param \Closure(Response, Request): void $send
     * @param null|RequestStart                 $start     when the request started; now if null
     */
    private function serve(Request $request, \Closure $handler, \Closure $operation, \Closure $send, ?RequestStart $start): void
    {
        $log = $this->log;
        $this->meter->start($start ?? new RequestStart(microtime(true)));
        $response = $this->guard(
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

        [$key, $budget] = $this->guard(
            function () use ($operation, $request): array {
                $key = $operation($request);

                return [$key, $this->budget($key)];
            },
            static function (\Throwable $error) use ($log): array {
                $log->channel('kernel')->critical('Request failed', ['exception' => $error]);

                return ['unknown', Budget::default()];
            },
        );
        $measurement = $this->meter->finish($key, $response->status);
        if ($this->debug || $this->readsHealth()) {
            $response = $response->withHeader(self::SERVER_TIMING_HEADER, sprintf(
                'app;dur=%d, db;dur=%d;desc="%d queries"',
                $measurement->durationMs,
                $measurement->databaseMs,
                $measurement->queries,
            ));
        }

        $send($response, $request);
        // The work after the response needs no slot.
        $this->transferLimit?->release();
        if (self::finishResponse()) {
            $this->runDueWorkAfterResponse($log);
        }
        $context = [
            'method' => $request->method,
            'operation' => $measurement->operation,
            'status' => $measurement->status,
            ...$measurement->logContext(),
        ];
        if ($budget->exceeds($measurement->durationMs)) {
            $log->channel('request')->warning('Request handled', $context);
        } else {
            $log->channel('request')->info('Request handled', $context);
        }
        $log->flush();
        $this->addToAggregates($measurement, $log);
    }

    /**
     * Whether the principal of the request may read the health figures
     * (ADR 045), which show the same figures as the Server-Timing header.
     * Only a request that authenticated a principal can hold it.
     */
    private function readsHealth(): bool
    {
        return null !== $this->security && $this->security->principal()->holds(SystemPermission::ReadHealth);
    }

    /**
     * The budget of an operation key (ADR 045): content delivery and
     * calendar feeds take as long as their file or feed is large, contacts
     * sync as long as the address book is, and files over WebDAV as long
     * as the file or folder is, and have none; an API operation has the
     * budget it registered; every other key has the default.
     */
    private function budget(string $operation): Budget
    {
        return match (true) {
            str_starts_with($operation, 'content:'), in_array($operation, ['feed', 'dav', 'dav:files'], true) => Budget::none(),
            str_contains($operation, '/') => $this->operations(true)->budget($operation),
            default => Budget::default(),
        };
    }

    /**
     * Adds the figures of the request to the hourly aggregates (ADR 045),
     * after the log has been flushed. Without a database, before the
     * setup, and during the update pause, whose migrations may still be
     * pending, nothing is written. A failure is logged as a warning and
     * never changes the response, which has been sent already.
     */
    private function addToAggregates(RequestMeasurement $measurement, Log $log): void
    {
        $this->guard(
            function () use ($measurement, $log): null {
                $sink = $this->aggregateSink();
                $failure = $sink?->add($measurement);
                if (null !== $failure) {
                    $log->channel('performance')->warning('Request figures not stored', ['failure' => $failure]);
                    $log->flush();
                }

                return null;
            },
            static function (\Throwable $error) use ($log): null {
                $log->channel('performance')->warning('Request figures not stored', ['exception' => $error]);
                $log->flush();

                return null;
            },
        );
    }

    /**
     * The store of the hourly aggregates, or null while its tables may
     * not exist.
     */
    private function aggregateSink(): ?AggregateSink
    {
        $persistence = $this->persistence;
        if (null === $persistence || true !== $this->installation()->isInstalled()) {
            return null;
        }
        $pause = $this->configuration->updatePause();
        if ($pause instanceof UpdatePauseFailure || null !== $pause->retryAfter) {
            return null;
        }

        return new DatabasePerformanceStore($persistence, $this->performanceRetentionDays);
    }

    /**
     * Sends the response to the client; a HEAD response without its body.
     */
    private static function send(Response $response, Request $request): void
    {
        $response->send('HEAD' !== $request->method);
    }

    /**
     * The operation key of a request below /api/ (ADR 045): "api:health"
     * for the health check, so monitoring pings stay apart; the
     * operation ID if an operation of that ID exists, otherwise
     * "api:unknown", so a client cannot invent keys.
     */
    private function apiOperation(Request $request): string
    {
        if (ApiRouter::HEALTH_PATH === $request->path) {
            return 'api:health';
        }
        $operationId = OperationRegistry::operationId($request);

        return null !== $operationId && in_array($operationId, $this->operations(true)->operationIds(), true) ? $operationId : 'api:unknown';
    }

    /**
     * The operation key of a request below /content/ (ADR 045):
     * "content:<prefix>" if an entry is registered for the prefix,
     * otherwise "content:unknown". The rest of the path, which may carry
     * a file name, is never part of it.
     *
     * @param null|list<ContentEntry> $entries
     */
    private function contentOperation(Request $request, ?array $entries): string
    {
        return 'content:'.(new ContentRouter($entries ?? $this->contentEntries())->registeredPrefix($request->path) ?? 'unknown');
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
            function () use ($log): null {
                $installed = $this->installation()->isInstalled();
                if ($installed instanceof IsInstalledFailure) {
                    $log->channel('scheduler')->critical('Scheduled work failed', ['failure' => $installed]);
                } elseif ($installed) {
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
