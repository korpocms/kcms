<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\App\Presentation\ApiRouter;
use Kcms\App\Presentation\PublicPlaceholderPage;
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

/**
 * Builds the application for one request and handles it. The front
 * controllers in public/ call it after reading the paths file; nothing
 * else depends on Composition (ADR 026).
 *
 * Core modules and facades are wired by hand through memoized methods, so
 * a request builds only what it uses. The database, for example, is
 * connected only when an operation or the log sink needs it.
 */
final class Kernel
{
    private const string CORRELATION_HEADER = 'X-Correlation-Id';

    private ?Clock $clock = null;

    private ?InstallationConfiguration $configuration = null;

    private ?Log $log = null;

    private bool $persistenceResolved = false;

    private ?Persistence $persistence = null;

    /**
     * @param array<string, string> $environment
     */
    public function __construct(
        private readonly InstallationPaths $paths,
        private readonly array $environment = [],
    ) {}

    /**
     * The kernel for the array the paths file returned.
     */
    public static function fromPathsFile(mixed $paths): self
    {
        return new self(InstallationPaths::fromPathsFile($paths), getenv());
    }

    /**
     * Handles a request below /api/.
     */
    public function handleApi(): void
    {
        $this->handle(function (Request $request): Response {
            $retryAfter = $this->configuration()->updatePauseRetryAfter();
            if (null !== $retryAfter) {
                return Problem::maintenance($retryAfter)->toResponse();
            }

            return $this->apiRouter()->handle($request);
        });
    }

    /**
     * Handles a request for a public page.
     */
    public function handlePublicPage(): void
    {
        $this->handle(static fn (): Response => new PublicPlaceholderPage()->render());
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

    private function apiRouter(): ApiRouter
    {
        return new ApiRouter(
            $this->operations(),
            new OriginCheck($this->configuration()->instanceOrigins()),
            new HealthCheck($this->persistence()),
            $this->log()->channel('http'),
        );
    }

    private function operations(): OperationRegistry
    {
        $operations = new OperationRegistry();
        foreach ($this->apiEntries() as $entry) {
            $operations->registerRoutes($entry);
        }

        return $operations;
    }

    /**
     * The API entries of the features, each created with its facade.
     *
     * @return list<ApiRoutes>
     */
    private function apiEntries(): array
    {
        return [];
    }

    /**
     * Runs the handler, sends its response, and writes the log after the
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
            $response = $handler($request)->withHeader(self::CORRELATION_HEADER, $log->correlationId());
        } catch (\Throwable $error) {
            if (null === $log) {
                error_log('kcms '.$error::class.': '.$error->getMessage());
            } else {
                $log->channel('kernel')->critical('Request failed', ['exception' => $error]);
            }
            $response = Problem::internalError()->toResponse();
        }

        $response->send('HEAD' !== $request->method);
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        }
        $log?->flush();
    }
}
