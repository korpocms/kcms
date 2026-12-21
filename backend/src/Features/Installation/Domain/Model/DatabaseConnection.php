<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

/**
 * The connection to the installation's database that the claimant enters.
 */
final readonly class DatabaseConnection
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
     * The connection, if host, database name, and user are not empty and
     * the port is between 1 and 65535.
     */
    #[\NoDiscard]
    public static function parse(string $host, int $port, string $name, string $user, #[\SensitiveParameter] string $password): ParseDatabaseConnectionFailure|self
    {
        return match (true) {
            '' === $host => ParseDatabaseConnectionFailure::EmptyHost,
            '' === $name => ParseDatabaseConnectionFailure::EmptyName,
            '' === $user => ParseDatabaseConnectionFailure::EmptyUser,
            $port < 1 || $port > 65535 => ParseDatabaseConnectionFailure::InvalidPort,
            default => new self($host, $port, $name, $user, $password),
        };
    }
}
