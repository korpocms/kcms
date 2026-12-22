<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * The SMTP server that sends the installation's mail, the sender
 * address, the headers added to every mail, and the most recipients of
 * one message to many recipients (ADR 031). Without a user name the
 * server is used without authentication.
 */
final readonly class MailSettings
{
    /** Recipients per message to many recipients while none are set. */
    public const int DEFAULT_BATCH_SIZE = 50;

    public const int MAX_BATCH_SIZE = 500;

    /**
     * @param list<MailHeader> $headers
     * @param int<1, 500>      $batchSize
     */
    private function __construct(
        public string $host,
        public int $port,
        public MailEncryption $encryption,
        public string $username,
        #[\SensitiveParameter]
        public string $password,
        public string $senderAddress,
        public array $headers,
        public int $batchSize,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function __debugInfo(): array
    {
        return [
            'host' => $this->host,
            'port' => $this->port,
            'encryption' => $this->encryption,
            'username' => $this->username,
            'password' => '[redacted]',
            'senderAddress' => $this->senderAddress,
            'headers' => $this->headers,
            'batchSize' => $this->batchSize,
        ];
    }

    /**
     * Checks every value and the headers one by one and as a list: at
     * most MailHeader::MAX_HEADERS, and no name twice in any case.
     *
     * @param list<array{name: string, value: string}> $headers
     * @param int                                      $batchSize the most recipients of one message to many recipients, 1 to MAX_BATCH_SIZE
     */
    #[\NoDiscard]
    public static function parse(
        string $host,
        int $port,
        MailEncryption $encryption,
        string $username,
        #[\SensitiveParameter]
        string $password,
        string $senderAddress,
        array $headers = [],
        int $batchSize = self::DEFAULT_BATCH_SIZE,
    ): ParseMailSettingsFailure|self {
        if (1 !== preg_match('/^[A-Za-z0-9.:\[\]-]{1,253}$/', $host)) {
            return MailSettingsInvalid::HostInvalid;
        }
        if ($port < 1 || $port > 65535) {
            return MailSettingsInvalid::PortInvalid;
        }
        if (self::hasControlCharacters($username)) {
            return MailSettingsInvalid::UsernameInvalid;
        }
        if (self::hasControlCharacters($password)) {
            return MailSettingsInvalid::PasswordInvalid;
        }
        if (false === filter_var($senderAddress, FILTER_VALIDATE_EMAIL)) {
            return MailSettingsInvalid::SenderAddressInvalid;
        }
        if ($batchSize < 1 || $batchSize > self::MAX_BATCH_SIZE) {
            return MailSettingsInvalid::BatchSizeInvalid;
        }
        $parsed = self::headers($headers);
        if ($parsed instanceof MailHeaderRefused) {
            return $parsed;
        }

        return new self($host, $port, $encryption, $username, $password, $senderAddress, $parsed, $batchSize);
    }

    /**
     * These settings with the password of others, such as the stored
     * ones; with no password if there are none.
     */
    public function withPasswordOf(?self $other): self
    {
        return new self($this->host, $this->port, $this->encryption, $this->username, $other->password ?? '', $this->senderAddress, $this->headers, $this->batchSize);
    }

    public function hasPassword(): bool
    {
        return '' !== $this->password;
    }

    /**
     * @param list<array{name: string, value: string}> $pairs
     *
     * @return list<MailHeader>|MailHeaderRefused
     */
    #[\NoDiscard]
    private static function headers(array $pairs): array|MailHeaderRefused
    {
        $headers = [];
        $names = [];
        foreach ($pairs as $index => $pair) {
            if ($index >= MailHeader::MAX_HEADERS) {
                return new MailHeaderRefused($index, MailHeaderProblem::TooMany);
            }
            $header = MailHeader::parse($pair['name'], $pair['value']);
            if ($header instanceof ParseMailHeaderFailure) {
                return new MailHeaderRefused($index, match ($header) {
                    ParseMailHeaderFailure::NameInvalid => MailHeaderProblem::NameInvalid,
                    ParseMailHeaderFailure::NameReserved => MailHeaderProblem::NameReserved,
                    ParseMailHeaderFailure::ValueInvalid => MailHeaderProblem::ValueInvalid,
                });
            }
            $name = strtolower($header->name);
            if (isset($names[$name])) {
                return new MailHeaderRefused($index, MailHeaderProblem::Duplicate);
            }
            $names[$name] = true;
            $headers[] = $header;
        }

        return $headers;
    }

    private static function hasControlCharacters(string $value): bool
    {
        return 1 === preg_match('/[\x00-\x1F\x7F]/', $value);
    }
}
