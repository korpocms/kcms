<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

/**
 * The typed configuration of this installation, read from the files in
 * the data directory's config/ (ADR 019):
 *
 * - database.php: the database connection, written by the setup flow
 * - instance.php: the instance's own origins, colour theme, debug mode, log and performance retention
 * - cache.php: the current cache generation
 * - network.php: private hosts that outgoing requests may reach (development only)
 *
 * A development release (the Docker checkout) falls back to the DB_*
 * environment variables while database.php does not exist. Other
 * releases never read the environment.
 */
final class InstallationConfiguration
{
    public const int DEFAULT_LOG_RETENTION_DAYS = 90;

    public const int DEFAULT_PERFORMANCE_RETENTION_DAYS = 90;

    private const string DATABASE = 'database';

    private const string INSTANCE = 'instance';

    private const string CACHE = 'cache';

    private const string NETWORK = 'network';

    private const string UPDATE_PAUSE = 'update-pause';

    private const int DEFAULT_RETRY_AFTER_SECONDS = 30;

    /**
     * The files read so far: each is read once per instance.
     *
     * @var array<string, ConfigurationLookup|ReadConfigurationFailure>
     */
    private array $files = [];

    /**
     * @param array<string, string> $environment the process environment, as getenv() returns it
     */
    public function __construct(
        public readonly InstallationPaths $paths,
        private readonly ConfigurationStore $store,
        private readonly array $environment = [],
    ) {}

    /**
     * The database settings; none while no database is configured.
     */
    #[\NoDiscard]
    public function database(): DatabaseFailure|DatabaseLookup
    {
        $read = $this->files[self::DATABASE] ??= $this->store->read(self::DATABASE);
        if ($read instanceof ReadConfigurationFailure) {
            return match (true) {
                $read instanceof ConfigurationFileError => DatabaseFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => DatabaseFailure::FileMalformed,
            };
        }
        $values = $read->values;
        if (null === $values) {
            return $this->paths->isDevelopmentRelease() ? $this->developmentDatabase() : new DatabaseLookup(null);
        }
        $host = $values['host'] ?? null;
        $port = $values['port'] ?? null;
        $name = $values['name'] ?? null;
        $user = $values['user'] ?? null;
        $password = $values['password'] ?? null;
        if (!is_string($host) || !is_int($port) || !is_string($name) || !is_string($user) || !is_string($password)) {
            return DatabaseFailure::FileInvalid;
        }
        $settings = DatabaseSettings::parse($host, $port, $name, $user, $password);

        return $settings instanceof DatabaseSettings ? new DatabaseLookup($settings) : DatabaseFailure::FileInvalid;
    }

    #[\NoDiscard]
    public function writeDatabase(DatabaseSettings $settings): ?WriteDatabaseFailure
    {
        $values = [
            'host' => $settings->host,
            'port' => $settings->port,
            'name' => $settings->name,
            'user' => $settings->user,
            'password' => $settings->password,
        ];

        $failure = $this->store->write(self::DATABASE, $values);
        if (null === $failure) {
            $this->files[self::DATABASE] = new ConfigurationLookup($values);
        }

        return match ($failure) {
            null => null,
            WriteConfigurationFailure::DirectoryNotCreated => WriteDatabaseFailure::DirectoryNotCreated,
            WriteConfigurationFailure::RandomnessUnavailable => WriteDatabaseFailure::RandomnessUnavailable,
            WriteConfigurationFailure::TemporaryFileNotWritten => WriteDatabaseFailure::TemporaryFileNotWritten,
            WriteConfigurationFailure::FileNotReplaced => WriteDatabaseFailure::FileNotReplaced,
        };
    }

    /**
     * The origins (scheme, host, and port) under which this instance is
     * reached, such as "https://verein.example". Empty until configured.
     *
     * @return InstanceOriginsFailure|list<string>
     */
    #[\NoDiscard]
    public function instanceOrigins(): array|InstanceOriginsFailure
    {
        $read = $this->files[self::INSTANCE] ??= $this->store->read(self::INSTANCE);
        if ($read instanceof ReadConfigurationFailure) {
            return match (true) {
                $read instanceof ConfigurationFileError => InstanceOriginsFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => InstanceOriginsFailure::FileMalformed,
            };
        }
        $entry = $read->values['origins'] ?? [];
        $origins = [];
        foreach (is_array($entry) ? $entry : [null] as $origin) {
            if (!is_string($origin)) {
                return InstanceOriginsFailure::EntryInvalid;
            }
            $origins[] = $origin;
        }

        return $origins;
    }

    /**
     * Replaces the instance's origins in instance.php and keeps its other
     * entries. The first origin is the main address, which links in mails
     * use. An empty list accepts the origin each request was sent to
     * again (ADR 030).
     *
     * @param list<string> $origins in the form of InstanceOrigin::normalize()
     */
    #[\NoDiscard]
    public function writeInstanceOrigins(array $origins): ?WriteInstanceOriginsFailure
    {
        $read = $this->files[self::INSTANCE] ??= $this->store->read(self::INSTANCE);
        if ($read instanceof ReadConfigurationFailure) {
            return match (true) {
                $read instanceof ConfigurationFileError => WriteInstanceOriginsFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => WriteInstanceOriginsFailure::FileMalformed,
            };
        }
        $values = ['origins' => $origins] + ($read->values ?? []);

        $failure = $this->store->write(self::INSTANCE, $values);
        if (null === $failure) {
            $this->files[self::INSTANCE] = new ConfigurationLookup($values);
        }

        return match ($failure) {
            null => null,
            WriteConfigurationFailure::DirectoryNotCreated => WriteInstanceOriginsFailure::DirectoryNotCreated,
            WriteConfigurationFailure::RandomnessUnavailable => WriteInstanceOriginsFailure::RandomnessUnavailable,
            WriteConfigurationFailure::TemporaryFileNotWritten => WriteInstanceOriginsFailure::TemporaryFileNotWritten,
            WriteConfigurationFailure::FileNotReplaced => WriteInstanceOriginsFailure::FileNotReplaced,
        };
    }

    /**
     * The identifier of the instance's colour theme, empty while none is
     * stored. The Association feature knows which themes exist.
     */
    #[\NoDiscard]
    public function instanceTheme(): InstanceThemeFailure|string
    {
        $read = $this->files[self::INSTANCE] ??= $this->store->read(self::INSTANCE);
        if ($read instanceof ReadConfigurationFailure) {
            return match (true) {
                $read instanceof ConfigurationFileError => InstanceThemeFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => InstanceThemeFailure::FileMalformed,
            };
        }
        $theme = $read->values['theme'] ?? '';

        return is_string($theme) ? $theme : InstanceThemeFailure::EntryInvalid;
    }

    /**
     * Replaces the instance's colour theme in instance.php and keeps its
     * other entries.
     */
    #[\NoDiscard]
    public function writeInstanceTheme(string $theme): ?WriteInstanceThemeFailure
    {
        $read = $this->files[self::INSTANCE] ??= $this->store->read(self::INSTANCE);
        if ($read instanceof ReadConfigurationFailure) {
            return match (true) {
                $read instanceof ConfigurationFileError => WriteInstanceThemeFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => WriteInstanceThemeFailure::FileMalformed,
            };
        }
        $values = ['theme' => $theme] + ($read->values ?? []);

        $failure = $this->store->write(self::INSTANCE, $values);
        if (null === $failure) {
            $this->files[self::INSTANCE] = new ConfigurationLookup($values);
        }

        return match ($failure) {
            null => null,
            WriteConfigurationFailure::DirectoryNotCreated => WriteInstanceThemeFailure::DirectoryNotCreated,
            WriteConfigurationFailure::RandomnessUnavailable => WriteInstanceThemeFailure::RandomnessUnavailable,
            WriteConfigurationFailure::TemporaryFileNotWritten => WriteInstanceThemeFailure::TemporaryFileNotWritten,
            WriteConfigurationFailure::FileNotReplaced => WriteInstanceThemeFailure::FileNotReplaced,
        };
    }

    /**
     * The hosts that outgoing requests may reach although they resolve to
     * private addresses, from config/network.php "allowedPrivateHosts":
     * host names, optionally with ":port". Only development and the update
     * lab, whose test repositories run inside Docker, write the file; the
     * installer never does, so production allows none (ADR 024).
     *
     * @return AllowedPrivateHostsFailure|list<string>
     */
    #[\NoDiscard]
    public function allowedPrivateHosts(): AllowedPrivateHostsFailure|array
    {
        $read = $this->files[self::NETWORK] ??= $this->store->read(self::NETWORK);
        if ($read instanceof ReadConfigurationFailure) {
            return match (true) {
                $read instanceof ConfigurationFileError => AllowedPrivateHostsFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => AllowedPrivateHostsFailure::FileMalformed,
            };
        }
        $entry = $read->values['allowedPrivateHosts'] ?? [];
        $hosts = [];
        foreach (is_array($entry) ? $entry : [null] as $host) {
            if (!is_string($host) || 1 !== preg_match('/^[a-z0-9.-]+(:\d{1,5})?$/i', $host)) {
                return AllowedPrivateHostsFailure::EntryInvalid;
            }
            $hosts[] = $host;
        }

        return $hosts;
    }

    /**
     * Whether debug log entries are stored (ADR 035).
     */
    #[\NoDiscard]
    public function debug(): bool|DebugFailure
    {
        $read = $this->files[self::INSTANCE] ??= $this->store->read(self::INSTANCE);
        if ($read instanceof ReadConfigurationFailure) {
            return match (true) {
                $read instanceof ConfigurationFileError => DebugFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => DebugFailure::FileMalformed,
            };
        }
        $debug = $read->values['debug'] ?? false;

        return is_bool($debug) ? $debug : DebugFailure::EntryInvalid;
    }

    #[\NoDiscard]
    public function logRetentionDays(): int|LogRetentionDaysFailure
    {
        $read = $this->files[self::INSTANCE] ??= $this->store->read(self::INSTANCE);
        if ($read instanceof ReadConfigurationFailure) {
            return match (true) {
                $read instanceof ConfigurationFileError => LogRetentionDaysFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => LogRetentionDaysFailure::FileMalformed,
            };
        }
        $days = $read->values['logRetentionDays'] ?? self::DEFAULT_LOG_RETENTION_DAYS;

        return is_int($days) && $days > 0 ? $days : LogRetentionDaysFailure::EntryInvalid;
    }

    /**
     * How many days the hourly performance figures are kept (ADR 045).
     */
    #[\NoDiscard]
    public function performanceRetentionDays(): int|PerformanceRetentionDaysFailure
    {
        $read = $this->files[self::INSTANCE] ??= $this->store->read(self::INSTANCE);
        if ($read instanceof ReadConfigurationFailure) {
            return match (true) {
                $read instanceof ConfigurationFileError => PerformanceRetentionDaysFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => PerformanceRetentionDaysFailure::FileMalformed,
            };
        }
        $days = $read->values['performanceRetentionDays'] ?? self::DEFAULT_PERFORMANCE_RETENTION_DAYS;

        return is_int($days) && $days > 0 ? $days : PerformanceRetentionDaysFailure::EntryInvalid;
    }

    /**
     * The cache directory of the current code generation (ADR 019). Every
     * change of code gets a new generation; until one is recorded, the
     * release ID is the generation.
     */
    #[\NoDiscard]
    public function cacheDirectory(): CacheDirectoryFailure|string
    {
        $read = $this->files[self::CACHE] ??= $this->store->read(self::CACHE);
        if ($read instanceof ReadConfigurationFailure) {
            return match (true) {
                $read instanceof ConfigurationFileError => CacheDirectoryFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => CacheDirectoryFailure::FileMalformed,
            };
        }
        $generation = $read->values['generation'] ?? $this->paths->releaseId;
        if (!is_string($generation) || 1 !== preg_match('/^[A-Za-z0-9][A-Za-z0-9.+_-]*$/', $generation)) {
            return CacheDirectoryFailure::EntryInvalid;
        }

        return $this->paths->cacheDirectory().'/'.$generation;
    }

    /**
     * The update pause (ADR 018). The pause file lies in tmp/, because it
     * never outlives an update. It is read anew on every call: the update
     * workflow changes it while a request runs.
     */
    #[\NoDiscard]
    public function updatePause(): UpdatePause|UpdatePauseFailure
    {
        $read = $this->pauseStore()->read(self::UPDATE_PAUSE);
        if ($read instanceof ReadConfigurationFailure) {
            return match (true) {
                $read instanceof ConfigurationFileError => UpdatePauseFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => UpdatePauseFailure::FileMalformed,
            };
        }
        $pause = $read->values;
        if (null === $pause) {
            return new UpdatePause();
        }
        $retryAfter = $pause['retryAfter'] ?? self::DEFAULT_RETRY_AFTER_SECONDS;
        $verifying = $pause['verifying'] ?? null;

        return new UpdatePause(
            retryAfter: is_int($retryAfter) && $retryAfter > 0 ? $retryAfter : self::DEFAULT_RETRY_AFTER_SECONDS,
            verifying: is_string($verifying) && '' !== $verifying ? $verifying : null,
        );
    }

    /**
     * Starts or changes the update pause (ADR 018). Only the update
     * workflow of the Packages feature calls it.
     *
     * @param null|string $verifying the update whose new code waits for its health check
     */
    #[\NoDiscard]
    public function writeUpdatePause(int $retryAfter, ?string $verifying = null): ?WriteUpdatePauseFailure
    {
        return match ($this->pauseStore()->write(self::UPDATE_PAUSE, ['retryAfter' => max(1, $retryAfter), 'verifying' => $verifying])) {
            null => null,
            WriteConfigurationFailure::DirectoryNotCreated => WriteUpdatePauseFailure::DirectoryNotCreated,
            WriteConfigurationFailure::RandomnessUnavailable => WriteUpdatePauseFailure::RandomnessUnavailable,
            WriteConfigurationFailure::TemporaryFileNotWritten => WriteUpdatePauseFailure::TemporaryFileNotWritten,
            WriteConfigurationFailure::FileNotReplaced => WriteUpdatePauseFailure::FileNotReplaced,
        };
    }

    /**
     * Ends the update pause.
     */
    #[\NoDiscard]
    public function removeUpdatePause(): ?RemoveUpdatePauseFailure
    {
        return match ($this->pauseStore()->delete(self::UPDATE_PAUSE)) {
            null => null,
            DeleteConfigurationFailure::FileNotDeleted => RemoveUpdatePauseFailure::FileNotDeleted,
        };
    }

    private function pauseStore(): ConfigurationStore
    {
        return new ConfigurationStore($this->paths->tmpDirectory());
    }

    #[\NoDiscard]
    private function developmentDatabase(): DatabaseFailure|DatabaseLookup
    {
        $host = $this->environment['DB_HOST'] ?? '';
        if ('' === $host) {
            return new DatabaseLookup(null);
        }
        $settings = DatabaseSettings::parse(
            host: $host,
            port: (int) ($this->environment['DB_PORT'] ?? '3306'),
            name: $this->environment['DB_NAME'] ?? 'kcms',
            user: $this->environment['DB_USER'] ?? 'kcms',
            password: $this->environment['DB_PASSWORD'] ?? '',
        );

        return $settings instanceof DatabaseSettings ? new DatabaseLookup($settings) : DatabaseFailure::EnvironmentInvalid;
    }
}
