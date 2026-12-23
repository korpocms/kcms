<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Internal\Assembly;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Logging\PublicApi\LogReader;
use Kcms\Core\Performance\PublicApi\AggregateReader;
use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Features\System\DataAccess\FileWorkerLimitStore;
use Kcms\Features\System\Domain\Internal\HealthService;
use Kcms\Features\System\Domain\Internal\SlowestRequests;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the System feature (ADR 026).
 */
final readonly class SystemAssembly
{
    /**
     * @param \Closure(string): Budget $budgets
     * @param \Closure(): bool         $showsCorrelation
     */
    public function __construct(
        private AggregateReader $aggregates,
        private LogReader $log,
        private ConfigurationStore $configuration,
        private \Closure $budgets,
        private \Closure $showsCorrelation,
        private LoggerInterface $logger,
    ) {}

    public function health(): HealthService
    {
        return new HealthService(
            $this->aggregates,
            new SlowestRequests($this->log, $this->logger),
            new FileWorkerLimitStore($this->configuration, $this->logger),
            $this->budgets,
            $this->showsCorrelation,
            $this->logger,
        );
    }
}
