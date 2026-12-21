<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

/**
 * The connection to the installation's database that the claimant enters.
 */
final readonly class DatabaseConnection
{
    public function __construct(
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
}
