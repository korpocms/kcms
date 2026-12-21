<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Packages\Domain\Extensions\PluginDescription;
use Kcms\Features\Packages\Domain\Extensions\PluginInspectionFailed;
use Kcms\Features\Packages\Domain\Extensions\PluginInspector;
use Kcms\Features\Packages\Domain\Model\PluginRecord;
use Kcms\Features\Packages\Domain\Model\PluginRejected;
use Kcms\Features\Packages\Domain\Model\PluginState;
use Kcms\Features\Packages\Domain\Model\UnknownPlugin;
use Kcms\Features\Packages\Domain\Ports\PluginMigrations;
use Kcms\Features\Packages\Domain\Ports\PluginRegistry;
use Psr\Log\LoggerInterface;

/**
 * The lifecycle of installed plugins (ADR 013): enabling checks a plugin
 * and runs its migrations, disabling keeps its files and data, and a
 * plugin that fails to load is marked failed until it is enabled again.
 *
 * In the development release, linked plugin directories count as
 * installed: they appear in the list and get a registry record without a
 * source when they are first enabled or disabled. Outside it, plugins
 * without a source are never loaded or enabled.
 *
 * Plugin migrations run when the plugin is enabled. Updates will run them
 * inside the update window with its snapshot (ADR 018).
 */
final readonly class PluginLifecycle
{
    private const int MAX_REASON_LENGTH = 255;

    /**
     * @param list<string> $linkedDirectories the absolute plugin directories linked in the development release
     */
    public function __construct(
        private PluginRegistry $registry,
        private PluginMigrations $migrations,
        private PluginInspector $inspector,
        private Clock $clock,
        private LoggerInterface $logger,
        private array $linkedDirectories,
        private bool $developmentRelease,
    ) {}

    /**
     * The registered plugins and the linked ones without a record, ordered
     * by ID, each with the problem that keeps it from working, if any.
     *
     * @return list<array{PluginRecord, ?string}>
     */
    public function plugins(): array
    {
        $plugins = [];
        foreach ($this->registry->all() as $record) {
            $plugins[$record->id] = [$record, $this->problemOf($record)];
        }
        foreach ($this->linkedDirectories as $directory) {
            try {
                $description = $this->inspector->inspect($directory);
                $plugins[$description->id] ??= [$this->linkedRecord($directory, $description, PluginState::Disabled), null];
            } catch (PluginInspectionFailed $failed) {
                $id = basename($directory);
                $plugins[$id] ??= [new PluginRecord($id, '', null, PluginState::Disabled, $directory, $this->clock->now()), $failed->getMessage()];
            }
        }
        ksort($plugins, SORT_STRING);

        return array_values($plugins);
    }

    /**
     * @throws UnknownPlugin
     * @throws PluginRejected if the plugin's manifest or requirements fail, or a migration fails
     */
    public function enable(string $id): PluginRecord
    {
        [$record, $directory] = $this->locate($id);
        if (null !== $record && $record->isLinked() && !$this->developmentRelease) {
            throw new PluginRejected('Linked plugins can be enabled only in the development release.');
        }

        try {
            $description = $this->inspector->inspect($directory);
        } catch (PluginInspectionFailed $failed) {
            throw new PluginRejected($failed->getMessage(), $failed);
        }
        if ($description->id !== $id) {
            throw new PluginRejected(sprintf('The plugin directory holds the plugin "%s", not "%s".', $description->id, $id));
        }

        $migrated = [];
        if (null !== $description->migrationsNamespace && null !== $description->migrationsDirectory) {
            try {
                $migrated = $this->migrations->migrate($id, $description->migrationsNamespace, $description->migrationsDirectory);
            } catch (\Throwable $error) {
                $this->logger->error('Plugin migration failed', ['plugin' => $id, 'exception' => $error]);

                throw new PluginRejected('A migration of the plugin failed; the log has the details.', $error);
            }
        }

        $enabled = null === $record
            ? $this->linkedRecord($directory, $description, PluginState::Enabled)
            : new PluginRecord($id, $description->version, $record->sourceId, PluginState::Enabled, $record->path, $record->installedAt);
        $this->registry->save($enabled);
        $this->logger->info('Plugin enabled', ['plugin' => $id, 'version' => $enabled->version, 'migrations' => $migrated]);

        return $enabled;
    }

    /**
     * @throws UnknownPlugin
     */
    public function disable(string $id): PluginRecord
    {
        [$record, $directory] = $this->locate($id);
        if (null === $record) {
            // A linked plugin without a record is disabled already.
            try {
                $description = $this->inspector->inspect($directory);
            } catch (PluginInspectionFailed) {
                $description = new PluginDescription($id, '', null, null);
            }

            return $this->linkedRecord($directory, $description, PluginState::Disabled);
        }

        $disabled = $record->withState(PluginState::Disabled);
        $this->registry->save($disabled);
        $this->logger->info('Plugin disabled', ['plugin' => $id]);

        return $disabled;
    }

    /**
     * The plugins to load in this request: the enabled ones, and outside
     * the development release only those installed from a source.
     *
     * @return list<PluginRecord>
     */
    public function loadable(): array
    {
        return array_values(array_filter(
            $this->registry->all(),
            fn (PluginRecord $record): bool => PluginState::Enabled === $record->state && (!$record->isLinked() || $this->developmentRelease),
        ));
    }

    /**
     * Marks an enabled plugin failed, so it is not loaded again until an
     * administrator enables it.
     */
    public function markFailed(string $id, string $reason): void
    {
        $record = $this->registry->find($id);
        if (null === $record || PluginState::Enabled !== $record->state) {
            return;
        }
        $reason = mb_substr($reason, 0, self::MAX_REASON_LENGTH);
        $this->registry->save($record->withState(PluginState::Failed, $reason));
        $this->logger->error('Plugin failed', ['plugin' => $id, 'reason' => $reason]);
    }

    private function problemOf(PluginRecord $record): ?string
    {
        if ($record->isLinked() && !$this->developmentRelease) {
            return 'Linked plugins work only in the development release.';
        }

        return PluginState::Failed === $record->state ? $record->failedReason : null;
    }

    /**
     * The record of the plugin, if it has one, and its directory: the
     * record's, or the linked directory that holds the plugin.
     *
     * @return array{?PluginRecord, string}
     *
     * @throws UnknownPlugin
     */
    private function locate(string $id): array
    {
        $record = $this->registry->find($id);
        if (null !== $record) {
            return [$record, $record->path];
        }
        foreach ($this->linkedDirectories as $directory) {
            try {
                if ($this->inspector->inspect($directory)->id === $id) {
                    return [null, $directory];
                }
            } catch (PluginInspectionFailed) {
                if (basename($directory) === $id) {
                    return [null, $directory];
                }
            }
        }

        throw new UnknownPlugin(sprintf('No plugin "%s" is installed.', $id));
    }

    private function linkedRecord(string $directory, PluginDescription $description, PluginState $state): PluginRecord
    {
        return new PluginRecord($description->id, $description->version, null, $state, $directory, $this->clock->now());
    }
}
