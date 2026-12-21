<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\App\Plugins\DiscoveryPluginInspector;
use Kcms\App\Presentation\PublicPlaceholderPage;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Features\Packages\Domain\Extensions\PluginInspectionFailed;
use Kcms\Features\Packages\Domain\PublicApi\EnabledPlugin;

/**
 * The smoke test of the first request on new code after an update
 * (ADR 017), in-process and without HTTP requests to the instance
 * (ADR 024): the database connects, the migration versions of the core
 * and of the enabled plugins match the code, the enabled plugins load, an
 * API operation dispatches, and the public page renders.
 *
 * Warming caches, such as the Doctrine metadata of the new generation, is
 * not part of it yet.
 */
final readonly class UpdateSmokeTest
{
    /** An operation every installation routes, for anonymous callers too. */
    private const string OPERATION = 'v1/installation.status';

    public function __construct(private Kernel $kernel) {}

    /**
     * The first problem found, or null if the new code is healthy.
     */
    public function problem(): ?string
    {
        $persistence = $this->kernel->persistence();
        if (null === $persistence || !$persistence->isReachable()) {
            return 'The database does not answer.';
        }

        $runner = $this->kernel->migrationRunner();
        $pending = $runner?->pending(MigrationSet::core($this->kernel->configuration()->paths)) ?? [];
        if ([] !== $pending) {
            return 'Core migrations have not run: '.implode(', ', $pending);
        }
        $inspector = new DiscoveryPluginInspector();
        $enabled = $this->kernel->packages()?->enabledPlugins() ?? [];
        foreach ($enabled as $plugin) {
            try {
                $description = $inspector->inspect($plugin->directory);
            } catch (PluginInspectionFailed $failed) {
                return sprintf('The plugin %s cannot be loaded: %s', $plugin->id, $failed->getMessage());
            }
            if (null !== $description->migrationsNamespace && null !== $description->migrationsDirectory) {
                $pending = $runner?->pending(MigrationSet::plugin($plugin->id, $description->migrationsNamespace, $description->migrationsDirectory)) ?? [];
                if ([] !== $pending) {
                    return sprintf('Migrations of the plugin %s have not run: %s', $plugin->id, implode(', ', $pending));
                }
            }
        }

        $origin = $this->kernel->configuration()->instanceOrigins()[0] ?? 'https://kcms.invalid';
        $response = $this->kernel->apiRouter()->handle(new Request(
            'POST',
            '/api/'.self::OPERATION,
            ['host' => (string) parse_url($origin, PHP_URL_HOST), 'origin' => $origin, 'content-type' => 'application/json'],
            '{}',
        ));
        if (200 !== $response->status) {
            return sprintf('The API operation %s answered %d.', self::OPERATION, $response->status);
        }
        // Building the router registered the plugins; one that failed is no longer enabled.
        $stillEnabled = array_map(static fn (EnabledPlugin $plugin): string => $plugin->id, $this->kernel->packages()?->enabledPlugins() ?? []);
        foreach ($enabled as $plugin) {
            if (!in_array($plugin->id, $stillEnabled, true)) {
                return sprintf('The plugin %s failed to register.', $plugin->id);
            }
        }

        $page = new PublicPlaceholderPage()->render();

        return 200 === $page->status ? null : sprintf('The public page answered %d.', $page->status);
    }
}
