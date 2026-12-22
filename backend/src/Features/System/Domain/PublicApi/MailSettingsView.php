<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The mail settings as administrators see them (ADR 031). The password
 * is never shown; passwordSet says whether one is stored. While no mail
 * server is configured, configured is false and the fields hold the
 * defaults of a new configuration.
 */
final readonly class MailSettingsView
{
    /**
     * @param list<MailHeaderEntry> $headers
     * @param int                   $batchSize the most recipients of one message to many recipients
     */
    public function __construct(
        public bool $configured,
        public string $host,
        public int $port,
        public MailEncryptionMode $encryption,
        public string $username,
        public bool $passwordSet,
        public string $senderAddress,
        public array $headers,
        public int $batchSize,
    ) {}
}
