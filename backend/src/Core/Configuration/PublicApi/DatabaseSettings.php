<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

/**
 * The connection settings of the installation's MariaDB or MySQL database.
 */
final readonly class DatabaseSettings
{
    private function __construct(
        public string $host,
        public int $port,
        public string $name,
        public string $user,
        #[\SensitiveParameter]
        public string $password,
    ) {}

    public function __debugInfo(): array
    {
        return ['host' => $this->host, 'port' => $this->port, 'name' => $this->name, 'user' => $this->user, 'password' => '[redacted]'];
    }

    /**
     * Checks settings from the configuration file, the environment, or the
     * setup flow.
     */
    #[\NoDiscard]
    public static function parse(
        string $host,
        int $port,
        string $name,
        string $user,
        #[\SensitiveParameter]
        string $password,
    ): ParseDatabaseSettingsFailure|self {
        return match (true) {
            '' === $host => ParseDatabaseSettingsFailure::EmptyHost,
            '' === $name => ParseDatabaseSettingsFailure::EmptyName,
            '' === $user => ParseDatabaseSettingsFailure::EmptyUser,
            $port < 1 || $port > 65535 => ParseDatabaseSettingsFailure::InvalidPort,
            default => new self($host, $port, $name, $user, $password),
        };
    }
}
