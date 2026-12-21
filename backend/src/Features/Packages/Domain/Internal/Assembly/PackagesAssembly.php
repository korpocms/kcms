<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Packages\DataAccess\DatabasePluginMigrations;
use Kcms\Features\Packages\DataAccess\SqlPluginRegistry;
use Kcms\Features\Packages\Domain\Extensions\PluginInspector;
use Kcms\Features\Packages\Domain\Internal\PluginLifecycle;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Packages feature (ADR 026).
 */
final class PackagesAssembly
{
    private ?PluginLifecycle $plugins = null;

    /**
     * @param list<string> $linkedDirectories
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly PluginInspector $inspector,
        private readonly array $linkedDirectories,
        private readonly bool $developmentRelease,
    ) {}

    public function plugins(): PluginLifecycle
    {
        return $this->plugins ??= new PluginLifecycle(
            new SqlPluginRegistry($this->persistence),
            new DatabasePluginMigrations(new MigrationRunner($this->persistence, $this->logger)),
            $this->inspector,
            $this->clock,
            $this->logger,
            $this->linkedDirectories,
            $this->developmentRelease,
        );
    }
}
