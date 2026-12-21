<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Network\PublicApi\HttpClient;
use Kcms\Core\Scheduler\PublicApi\Job;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Packages\Domain\Internal\Assembly\PackagesAssembly;
use Kcms\Features\Packages\Domain\Internal\UpdateCheck;
use Kcms\Features\Packages\Domain\Internal\UpdateRunner;
use Psr\Log\LoggerInterface;

/**
 * The updates of the core (ADR 017, ADR 018). Updates run as scheduled
 * work without a caller.
 */
final class PackagesFacade
{
    private ?PackagesAssembly $assembly = null;

    /**
     * @param string $documentRoot the directory of the front controllers and the paths file, which updates switch
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly InstallationConfiguration $configuration,
        private readonly string $documentRoot,
        private readonly HttpClient $http,
    ) {}

    /**
     * The scheduled jobs of updates (ADR 018, ADR 033): the update check
     * every six hours and the update run, which continues open updates
     * step by step. Unprotected for the composition in app: scheduled work
     * runs without a caller.
     *
     * @return list<Job>
     */
    #[Unprotected]
    public function jobs(): array
    {
        return [
            new UpdateCheckJob(fn (): UpdateCheck => $this->assembly()->updateCheck(), $this->logger),
            new UpdateRunJob(fn (): UpdateRunner => $this->assembly()->updateRunner(), $this->logger),
        ];
    }

    /**
     * Settles the update whose new code is active (ADR 017): runs the smoke
     * test in this first request on the new code and completes the update,
     * or rolls it back. Unprotected for the kernel in app: the request that
     * settles is any request, also an anonymous one, and it never returns
     * data.
     *
     * @param string              $updateId  the update the pause names
     * @param \Closure(): ?string $smokeTest the problem of the new code, or null if it is healthy
     *
     * @return bool whether the pause ended with the new code active
     */
    #[Unprotected]
    public function settleUpdate(string $updateId, \Closure $smokeTest): bool
    {
        return $this->assembly()->updateVerification()->settle($updateId, $smokeTest);
    }

    private function assembly(): PackagesAssembly
    {
        return $this->assembly ??= new PackagesAssembly(
            $this->persistence,
            $this->clock,
            $this->logger,
            $this->configuration,
            $this->documentRoot,
            $this->http,
        );
    }
}
