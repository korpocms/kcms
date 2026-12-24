<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\App\Presentation\PublicPlaceholderPage;
use Kcms\Core\Configuration\PublicApi\InstanceOriginsFailure;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Database\PublicApi\PendingMigrationsFailure;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Features\Packages\Domain\PublicApi\RunSmokeTestFailure;
use Kcms\Features\Packages\Domain\PublicApi\SmokeTest;
use Kcms\Features\Packages\Domain\PublicApi\SmokeTestError;
use Kcms\Features\Packages\Domain\PublicApi\SmokeTestMigrationsPending;
use Kcms\Features\Packages\Domain\PublicApi\SmokeTestOperationFailed;
use Kcms\Features\Packages\Domain\PublicApi\SmokeTestPageFailed;
use Psr\Log\LoggerInterface;

/**
 * The smoke test of the first request on new code after an update
 * (ADR 017), in-process and without HTTP requests to the instance
 * (ADR 024): a kernel of the new code opens, the database connects, the migration versions of the core
 * match the code, an API operation dispatches, and the public page
 * renders.
 *
 * Warming caches, such as the Doctrine metadata of the new generation, is
 * not part of it yet.
 */
final readonly class UpdateSmokeTest implements SmokeTest
{
    /** An operation every installation routes, for anonymous callers too. */
    private const string OPERATION = 'v1/installation.status';

    /**
     * @param \Closure(): (Kernel|OpenKernelFailure)                                                                      $openKernel opens a kernel of the new code
     * @param \Closure(\Closure(): ?RunSmokeTestFailure, \Closure(\Throwable): RunSmokeTestFailure): ?RunSmokeTestFailure $guard      the crash handler of the kernel that runs the test
     */
    public function __construct(
        private \Closure $openKernel,
        private \Closure $guard,
        private LoggerInterface $logger,
    ) {}

    /**
     * Runs the checks under the crash handler: the new code may be broken
     * in any way, and that is what the smoke test finds out. A crash is
     * logged here and fails the test.
     */
    #[\NoDiscard]
    public function run(): ?RunSmokeTestFailure
    {
        return ($this->guard)(
            fn (): ?RunSmokeTestFailure => $this->check(),
            function (\Throwable $error): RunSmokeTestFailure {
                $this->logger->critical('Update smoke test crashed', ['exception' => $error]);

                return SmokeTestError::Crashed;
            },
        );
    }

    #[\NoDiscard]
    private function check(): ?RunSmokeTestFailure
    {
        $kernel = ($this->openKernel)();
        if ($kernel instanceof OpenKernelFailure) {
            return match ($kernel) {
                OpenKernelFailure::ConfigurationInvalid => SmokeTestError::ConfigurationInvalid,
                OpenKernelFailure::RandomnessUnavailable => SmokeTestError::RandomnessUnavailable,
            };
        }
        $persistence = $kernel->persistence();
        if (null === $persistence || !$persistence->isReachable()) {
            return SmokeTestError::DatabaseUnreachable;
        }

        $pending = $kernel->migrationRunner()?->pending(MigrationSet::core($kernel->configuration()->paths)) ?? [];
        if ($pending instanceof PendingMigrationsFailure) {
            return match ($pending) {
                PendingMigrationsFailure::DirectoryMissing => SmokeTestError::MigrationsDirectoryMissing,
                PendingMigrationsFailure::MigrationFailed => SmokeTestError::MigrationsInvalid,
                PendingMigrationsFailure::DatabaseFailed => SmokeTestError::MigrationsDatabaseFailed,
            };
        }
        if ([] !== $pending) {
            return new SmokeTestMigrationsPending($pending);
        }

        $origins = $kernel->configuration()->instanceOrigins();
        if ($origins instanceof InstanceOriginsFailure) {
            return match ($origins) {
                InstanceOriginsFailure::FileUnreadable => SmokeTestError::OriginsFileUnreadable,
                InstanceOriginsFailure::FileMalformed => SmokeTestError::OriginsFileMalformed,
                InstanceOriginsFailure::EntryInvalid => SmokeTestError::OriginsEntryInvalid,
            };
        }
        $origin = $origins[0] ?? 'https://kcms.invalid';
        // An update runs only after the setup is finished (ADR 025).
        $response = $kernel->apiRouter(true)->handle(new Request(
            'POST',
            '/api/'.self::OPERATION,
            ['host' => (string) parse_url($origin, PHP_URL_HOST), 'origin' => $origin, 'content-type' => 'application/json'],
            '{}',
        ));
        if (200 !== $response->status) {
            return new SmokeTestOperationFailed(self::OPERATION, $response->status);
        }
        $page = new PublicPlaceholderPage()->render(null);

        return 200 === $page->status ? null : new SmokeTestPageFailed($page->status);
    }
}
