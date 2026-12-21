<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Network\PublicApi\HttpClient;
use Kcms\Core\Scheduler\PublicApi\Job;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Packages\Domain\Extensions\PluginFrontend;
use Kcms\Features\Packages\Domain\Extensions\PluginFrontends;
use Kcms\Features\Packages\Domain\Extensions\PluginInspector;
use Kcms\Features\Packages\Domain\Extensions\PluginNavigationEntry;
use Kcms\Features\Packages\Domain\Internal\Assembly\PackagesAssembly;
use Kcms\Features\Packages\Domain\Internal\UpdateCheck;
use Kcms\Features\Packages\Domain\Internal\UpdateRunner;
use Kcms\Features\Packages\Domain\Model\PluginRecord;
use Kcms\Features\Packages\Domain\Model\PluginRejected;
use Kcms\Features\Packages\Domain\Model\PluginState;
use Kcms\Features\Packages\Domain\Model\UnknownPlugin;
use Psr\Log\LoggerInterface;

/**
 * The installed plugins and their lifecycle (ADR 013), and the updates of
 * the core and the plugins (ADR 017, ADR 018). Administrators list,
 * enable, and disable plugins with the permission packages.manage; updates
 * run as scheduled work without a caller.
 *
 * Two methods serve the plugin runtime in app and are unprotected on
 * purpose: which plugins are loaded must not depend on the caller,
 * because every request, also an anonymous one, runs with the same
 * plugins, and each plugin operation checks its own permission. They
 * are not reachable through the API.
 */
final class PackagesFacade
{
    private ?PackagesAssembly $assembly = null;

    /**
     * @param list<string> $linkedDirectories the absolute plugin directories linked in the development release, the only one that loads them
     * @param string       $documentRoot      the directory of the front controllers and the paths file, which updates switch
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly PluginInspector $inspector,
        private readonly PluginFrontends $frontends,
        private readonly array $linkedDirectories,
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
            new UpdateCheckJob(fn (): UpdateCheck => $this->assembly()->updateCheck()),
            new UpdateRunJob(fn (): UpdateRunner => $this->assembly()->updateRunner()),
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

    /**
     * The installed plugins and, in the development release, the linked
     * ones, ordered by ID.
     *
     * @return list<PluginView>
     */
    public function plugins(): array
    {
        $this->security->require(PackagesPermission::Manage);

        return array_map(
            static fn (array $plugin): PluginView => self::view($plugin[0], $plugin[1]),
            $this->assembly()->plugins()->plugins(),
        );
    }

    /**
     * Checks the plugin, runs its pending migrations, and enables it.
     *
     * @throws PackagesFailed with UnknownPlugin or PluginRejected
     */
    public function enablePlugin(string $id): PluginView
    {
        $this->security->require(PackagesPermission::Manage);

        try {
            return self::view($this->assembly()->plugins()->enable($id), null);
        } catch (UnknownPlugin $unknown) {
            throw new PackagesFailed(PackagesErrorCode::UnknownPlugin, $unknown->getMessage(), $unknown);
        } catch (PluginRejected $rejected) {
            throw new PackagesFailed(PackagesErrorCode::PluginRejected, $rejected->getMessage(), $rejected);
        }
    }

    /**
     * Disables the plugin; its files and data stay.
     *
     * @throws PackagesFailed with UnknownPlugin
     */
    public function disablePlugin(string $id): PluginView
    {
        $this->security->require(PackagesPermission::Manage);

        try {
            return self::view($this->assembly()->plugins()->disable($id), null);
        } catch (UnknownPlugin $unknown) {
            throw new PackagesFailed(PackagesErrorCode::UnknownPlugin, $unknown->getMessage(), $unknown);
        }
    }

    /**
     * The plugins the runtime loads in this request (ADR 011). Unprotected
     * for the runtime in app; see the class comment.
     *
     * @return list<EnabledPlugin>
     */
    #[Unprotected]
    public function enabledPlugins(): array
    {
        return array_map(
            static fn (PluginRecord $record): EnabledPlugin => new EnabledPlugin($record->id, $record->version, $record->path),
            $this->assembly()->plugins()->loadable(),
        );
    }

    /**
     * Marks an enabled plugin failed because loading or registering it
     * failed (ADR 011). It stays failed until an administrator enables it
     * again. Unprotected for the runtime in app; see the class comment.
     */
    #[Unprotected]
    public function reportPluginFailure(string $id, string $reason): void
    {
        $this->assembly()->plugins()->markFailed($id, $reason);
    }

    /**
     * The frontend metadata of the plugins that registered in this
     * request (ADR 012). Everyone may read it: the app needs it before and
     * after login. Navigation entries that need a permission are left out
     * for callers without it; the plugins' operations check permissions
     * themselves.
     *
     * @return list<PluginFrontendView>
     */
    #[Unprotected]
    public function pluginFrontends(): array
    {
        $granted = $this->security->principal()->permissionNames;

        return array_map(
            static fn (PluginFrontend $plugin): PluginFrontendView => new PluginFrontendView(
                $plugin->id,
                $plugin->version,
                $plugin->contract,
                $plugin->entryUrl,
                array_values(array_map(
                    static fn (PluginNavigationEntry $entry): PluginNavigationView => new PluginNavigationView($entry->label, $entry->path),
                    array_filter($plugin->navigation, static fn (PluginNavigationEntry $entry): bool => null === $entry->permission || in_array($entry->permission, $granted, true)),
                )),
            ),
            $this->frontends->registeredPlugins(),
        );
    }

    private static function view(PluginRecord $record, ?string $problem): PluginView
    {
        return new PluginView(
            $record->id,
            $record->version,
            match ($record->state) {
                PluginState::Enabled => PluginStatus::Enabled,
                PluginState::Disabled => PluginStatus::Disabled,
                PluginState::Failed => PluginStatus::Failed,
            },
            $record->isLinked(),
            $problem,
        );
    }

    private function assembly(): PackagesAssembly
    {
        return $this->assembly ??= new PackagesAssembly(
            $this->persistence,
            $this->clock,
            $this->logger,
            $this->inspector,
            $this->linkedDirectories,
            $this->configuration,
            $this->documentRoot,
            $this->http,
        );
    }
}
