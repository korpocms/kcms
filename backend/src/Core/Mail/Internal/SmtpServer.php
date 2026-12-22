<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\Internal;

/**
 * The SMTP server PhpMailerTransport connects to. An empty user name
 * means no authentication.
 */
final readonly class SmtpServer
{
    public function __construct(
        public string $host,
        public int $port,
        public SmtpSecurity $security,
        public string $username,
        #[\SensitiveParameter]
        public string $password,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function __debugInfo(): array
    {
        return ['host' => $this->host, 'port' => $this->port, 'security' => $this->security, 'username' => $this->username, 'password' => '[redacted]'];
    }
}
