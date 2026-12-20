<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

/**
 * The connection settings of the installation's MariaDB or MySQL database.
 */
final readonly class DatabaseSettings
{
    public function __construct(
        public string $host,
        public int $port,
        public string $name,
        public string $user,
        #[\SensitiveParameter]
        public string $password,
    ) {
        if ('' === $host || '' === $name || '' === $user) {
            throw new \InvalidArgumentException('Host, database name, and user must not be empty.');
        }
        if ($port < 1 || $port > 65535) {
            throw new \InvalidArgumentException(sprintf('Invalid database port %d.', $port));
        }
    }

    public function __debugInfo(): array
    {
        return ['host' => $this->host, 'port' => $this->port, 'name' => $this->name, 'user' => $this->user, 'password' => '[redacted]'];
    }
}
