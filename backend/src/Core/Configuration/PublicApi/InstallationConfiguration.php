<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

/**
 * The typed configuration of this installation, read from the files in
 * the data directory's config/ (ADR 019):
 *
 * - database.php: the database connection, written by the setup flow
 * - instance.php: the instance's own origins, debug mode, log retention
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

    private const string DATABASE = 'database';

    private const string INSTANCE = 'instance';

    private const string CACHE = 'cache';

    private const string NETWORK = 'network';

    private const string UPDATE_PAUSE = 'update-pause';

    private const int DEFAULT_RETRY_AFTER_SECONDS = 30;

    /** @var array<string, null|array<mixed>> */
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
     * The database settings, or null while no database is configured.
     */
    public function database(): ?DatabaseSettings
    {
        $values = $this->file(self::DATABASE);
        if (null !== $values) {
            return self::settings(DatabaseSettings::parse(
                host: self::string($values, 'host', self::DATABASE),
                port: self::int($values, 'port', self::DATABASE),
                name: self::string($values, 'name', self::DATABASE),
                user: self::string($values, 'user', self::DATABASE),
                password: self::string($values, 'password', self::DATABASE),
            ));
        }

        return $this->paths->isDevelopmentRelease() ? $this->developmentDatabase() : null;
    }

    public function writeDatabase(DatabaseSettings $settings): void
    {
        $this->write(self::DATABASE, [
            'host' => $settings->host,
            'port' => $settings->port,
            'name' => $settings->name,
            'user' => $settings->user,
            'password' => $settings->password,
        ]);
    }

    /**
     * The origins (scheme, host, and port) under which this instance is
     * reached, such as "https://verein.example". Empty until configured.
     *
     * @return list<string>
     */
    public function instanceOrigins(): array
    {
        $origins = $this->file(self::INSTANCE)['origins'] ?? [];
        if (!is_array($origins)) {
            throw self::invalid(self::INSTANCE, 'origins');
        }

        return array_values(array_map(
            static fn (mixed $origin): string => is_string($origin) ? $origin : throw self::invalid(self::INSTANCE, 'origins'),
            $origins,
        ));
    }

    /**
     * The hosts that outgoing requests may reach although they resolve to
     * private addresses, from config/network.php "allowedPrivateHosts":
     * host names, optionally with ":port". Only development and the update
     * lab, whose test repositories run inside Docker, write the file; the
     * installer never does, so production allows none (ADR 024).
     *
     * @return list<string>
     */
    public function allowedPrivateHosts(): array
    {
        $hosts = $this->file(self::NETWORK)['allowedPrivateHosts'] ?? [];
        if (!is_array($hosts)) {
            throw self::invalid(self::NETWORK, 'allowedPrivateHosts');
        }

        return array_values(array_map(
            static fn (mixed $host): string => is_string($host) && 1 === preg_match('/^[a-z0-9.-]+(:\d{1,5})?$/i', $host) ? $host : throw self::invalid(self::NETWORK, 'allowedPrivateHosts'),
            $hosts,
        ));
    }

    /**
     * Whether debug log entries are stored (ADR 035).
     */
    public function debug(): bool
    {
        $debug = $this->file(self::INSTANCE)['debug'] ?? false;

        return is_bool($debug) ? $debug : throw self::invalid(self::INSTANCE, 'debug');
    }

    public function logRetentionDays(): int
    {
        $days = $this->file(self::INSTANCE)['logRetentionDays'] ?? self::DEFAULT_LOG_RETENTION_DAYS;

        return is_int($days) && $days > 0 ? $days : throw self::invalid(self::INSTANCE, 'logRetentionDays');
    }

    /**
     * The cache directory of the current code generation (ADR 019). Every
     * change of code gets a new generation; until one is recorded, the
     * release ID is the generation.
     */
    public function cacheDirectory(): string
    {
        $generation = $this->file(self::CACHE)['generation'] ?? $this->paths->releaseId;
        if (!is_string($generation) || 1 !== preg_match('/^[A-Za-z0-9][A-Za-z0-9.+_-]*$/', $generation)) {
            throw self::invalid(self::CACHE, 'generation');
        }

        return $this->paths->cacheDirectory().'/'.$generation;
    }

    /**
     * While an update pauses the installation (ADR 018), the seconds after
     * which clients should retry; null when there is no pause. The pause
     * file lies in tmp/, because it never outlives an update.
     */
    public function updatePauseRetryAfter(): ?int
    {
        $pause = self::values($this->pauseStore()->read(self::UPDATE_PAUSE));
        if (null === $pause) {
            return null;
        }
        $retryAfter = $pause['retryAfter'] ?? self::DEFAULT_RETRY_AFTER_SECONDS;

        return is_int($retryAfter) && $retryAfter > 0 ? $retryAfter : self::DEFAULT_RETRY_AFTER_SECONDS;
    }

    /**
     * The ID of the update whose new code is active and waits for the
     * health check of the first request on it (ADR 017), or null if there
     * is no pause or the pause is still before the switch.
     */
    public function updatePauseVerifying(): ?string
    {
        $verifying = self::values($this->pauseStore()->read(self::UPDATE_PAUSE))['verifying'] ?? null;

        return is_string($verifying) && '' !== $verifying ? $verifying : null;
    }

    /**
     * Starts or changes the update pause (ADR 018). Only the update
     * workflow of the Packages feature calls it.
     *
     * @param null|string $verifying the update whose new code waits for its health check
     */
    public function writeUpdatePause(int $retryAfter, ?string $verifying = null): void
    {
        if (null !== $this->pauseStore()->write(self::UPDATE_PAUSE, ['retryAfter' => max(1, $retryAfter), 'verifying' => $verifying])) {
            throw new \RuntimeException('Cannot write the update pause file.');
        }
    }

    /**
     * Ends the update pause.
     */
    public function removeUpdatePause(): void
    {
        if (null !== $this->pauseStore()->delete(self::UPDATE_PAUSE)) {
            throw new \RuntimeException('Cannot delete the update pause file.');
        }
    }

    private function pauseStore(): ConfigurationStore
    {
        return new ConfigurationStore($this->paths->tmpDirectory());
    }

    /**
     * @return null|array<mixed>
     */
    private function file(string $name): ?array
    {
        if (!array_key_exists($name, $this->files)) {
            $this->files[$name] = self::values($this->store->read($name));
        }

        return $this->files[$name];
    }

    /**
     * @param array<mixed> $values
     */
    private function write(string $name, array $values): void
    {
        if (null !== $this->store->write($name, $values)) {
            throw new \RuntimeException(sprintf('Cannot write the configuration file %s.php.', $name));
        }
        $this->files[$name] = $values;
    }

    private function developmentDatabase(): ?DatabaseSettings
    {
        $host = $this->environment['DB_HOST'] ?? '';
        if ('' === $host) {
            return null;
        }

        return self::settings(DatabaseSettings::parse(
            host: $host,
            port: (int) ($this->environment['DB_PORT'] ?? '3306'),
            name: $this->environment['DB_NAME'] ?? 'kcms',
            user: $this->environment['DB_USER'] ?? 'kcms',
            password: $this->environment['DB_PASSWORD'] ?? '',
        ));
    }

    private static function settings(DatabaseSettings|ParseDatabaseSettingsFailure $settings): DatabaseSettings
    {
        return $settings instanceof DatabaseSettings ? $settings : throw new \InvalidArgumentException(sprintf('Invalid database settings: %s.', $settings->name));
    }

    /**
     * @param array<mixed> $values
     */
    private static function string(array $values, string $key, string $file): string
    {
        return is_string($values[$key] ?? null) ? $values[$key] : throw self::invalid($file, $key);
    }

    /**
     * @param array<mixed> $values
     */
    private static function int(array $values, string $key, string $file): int
    {
        return is_int($values[$key] ?? null) ? $values[$key] : throw self::invalid($file, $key);
    }

    /**
     * @return null|array<mixed>
     */
    private static function values(ConfigurationLookup|ReadConfigurationFailure $read): ?array
    {
        return $read instanceof ConfigurationLookup ? $read->values : throw new \UnexpectedValueException('Invalid configuration file.');
    }

    private static function invalid(string $file, string $key): \UnexpectedValueException
    {
        return new \UnexpectedValueException(sprintf('The configuration file %s.php has no valid "%s" entry.', $file, $key));
    }
}
