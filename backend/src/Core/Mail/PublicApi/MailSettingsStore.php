<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Configuration\PublicApi\ConfigurationFileError;
use Kcms\Core\Configuration\PublicApi\ConfigurationMalformed;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Configuration\PublicApi\ReadConfigurationFailure;
use Kcms\Core\Configuration\PublicApi\WriteConfigurationFailure;
use Psr\Log\LoggerInterface;

/**
 * The mail settings in config/mail.php of the data directory (ADR 019,
 * ADR 031): host, port, encryption, username, password, sender_address,
 * headers as a list of name and value, and batch_size. A file without
 * batch_size, written before it existed, has the default batch size.
 * The configuration store replaces the file atomically.
 *
 * A development release (the Docker checkout) falls back to the
 * environment variables MAIL_HOST and MAIL_PORT, without authentication
 * or encryption, while mail.php does not exist, so local mail reaches
 * Mailpit. Other releases never read the environment.
 */
final class MailSettingsStore
{
    private const string FILE = 'mail';

    private const string DEVELOPMENT_SENDER = 'kcms@kcms.test';

    private ?MailSettingsLookup $lookup = null;

    /**
     * @param array<string, string> $environment the process environment, as getenv() returns it
     */
    public function __construct(
        private readonly ConfigurationStore $store,
        private readonly InstallationPaths $paths,
        private readonly LoggerInterface $logger,
        private readonly array $environment = [],
    ) {}

    /**
     * The settings; none while no mail server is configured.
     */
    #[\NoDiscard]
    public function read(): MailSettingsLookup|ReadMailSettingsFailure
    {
        if (null !== $this->lookup) {
            return $this->lookup;
        }
        $stored = $this->stored();
        if ($stored instanceof ReadMailSettingsFailure) {
            return $stored;
        }
        $lookup = null === $stored->settings ? $this->developmentSettings() : $stored;
        if ($lookup instanceof MailSettingsLookup) {
            $this->lookup = $lookup;
        }

        return $lookup;
    }

    /**
     * Writes the settings to mail.php. The log names what changed, the
     * header names only when they change, and never the password or the
     * header values.
     *
     * @param bool $keepPassword whether to keep the stored password instead
     *                           of the one in the settings; a fallback from
     *                           the environment has none to keep
     */
    #[\NoDiscard]
    public function save(MailSettings $settings, bool $keepPassword = false): MailSettings|SaveMailSettingsFailure
    {
        $stored = $this->stored();
        if ($keepPassword) {
            if ($stored instanceof ReadMailSettingsFailure) {
                return SaveMailSettingsFailure::StoredSettingsUnreadable;
            }
            $settings = $settings->withPasswordOf($stored->settings);
        }
        $failure = $this->store->write(self::FILE, [
            'host' => $settings->host,
            'port' => $settings->port,
            'encryption' => $settings->encryption->value,
            'username' => $settings->username,
            'password' => $settings->password,
            'sender_address' => $settings->senderAddress,
            'headers' => array_map(static fn (MailHeader $header): array => ['name' => $header->name, 'value' => $header->value], $settings->headers),
            'batch_size' => $settings->batchSize,
        ]);
        if ($failure instanceof WriteConfigurationFailure) {
            $this->logger->error('Mail settings not saved', ['failure' => $failure]);

            return SaveMailSettingsFailure::NotWritten;
        }
        $this->lookup = new MailSettingsLookup($settings);
        $this->logChange($stored instanceof MailSettingsLookup ? $stored->settings : null, $settings);

        return $settings;
    }

    /**
     * The settings in mail.php, without the fallback.
     */
    #[\NoDiscard]
    private function stored(): MailSettingsLookup|ReadMailSettingsFailure
    {
        $read = $this->store->read(self::FILE);
        if ($read instanceof ReadConfigurationFailure) {
            return match (true) {
                $read instanceof ConfigurationFileError => ReadMailSettingsFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => ReadMailSettingsFailure::FileMalformed,
            };
        }
        if (null === $read->values) {
            return new MailSettingsLookup(null);
        }
        $settings = self::decode($read->values);

        return $settings instanceof MailSettings ? new MailSettingsLookup($settings) : ReadMailSettingsFailure::FileInvalid;
    }

    #[\NoDiscard]
    private function developmentSettings(): MailSettingsLookup|ReadMailSettingsFailure
    {
        $host = $this->environment['MAIL_HOST'] ?? '';
        if (!$this->paths->isDevelopmentRelease() || '' === $host) {
            return new MailSettingsLookup(null);
        }
        $settings = MailSettings::parse(
            host: $host,
            port: (int) ($this->environment['MAIL_PORT'] ?? '1025'),
            encryption: MailEncryption::None,
            username: '',
            password: '',
            senderAddress: self::DEVELOPMENT_SENDER,
        );

        return $settings instanceof MailSettings ? new MailSettingsLookup($settings) : ReadMailSettingsFailure::EnvironmentInvalid;
    }

    private function logChange(?MailSettings $previous, MailSettings $saved): void
    {
        $context = [
            'host' => $saved->host,
            'port' => $saved->port,
            'encryption' => $saved->encryption->value,
            'authenticated' => '' !== $saved->username,
            'senderAddress' => $saved->senderAddress,
            'batchSize' => $saved->batchSize,
            'passwordChanged' => $previous?->password !== $saved->password,
        ];
        $headerNames = self::headerNames($saved);
        if (null === $previous || self::headerNames($previous) !== $headerNames) {
            $context['headers'] = $headerNames;
        }
        $this->logger->info('Mail settings changed', $context);
    }

    /**
     * The settings of a mail.php, or null if an entry is missing, has the
     * wrong type, or is refused.
     *
     * @param array<mixed> $values
     */
    private static function decode(array $values): ?MailSettings
    {
        $host = $values['host'] ?? null;
        $port = $values['port'] ?? null;
        $encryption = is_string($values['encryption'] ?? null) ? MailEncryption::tryFrom($values['encryption']) : null;
        $username = $values['username'] ?? null;
        $password = $values['password'] ?? null;
        $senderAddress = $values['sender_address'] ?? null;
        $headers = self::headerPairs($values['headers'] ?? []);
        $batchSize = $values['batch_size'] ?? MailSettings::DEFAULT_BATCH_SIZE;
        if (!is_string($host) || !is_int($port) || null === $encryption || !is_string($username) || !is_string($password) || !is_string($senderAddress) || null === $headers || !is_int($batchSize)) {
            return null;
        }
        $settings = MailSettings::parse($host, $port, $encryption, $username, $password, $senderAddress, $headers, $batchSize);

        return $settings instanceof MailSettings ? $settings : null;
    }

    /**
     * @return null|list<array{name: string, value: string}>
     */
    private static function headerPairs(mixed $headers): ?array
    {
        if (!is_array($headers) || !array_is_list($headers)) {
            return null;
        }
        $pairs = [];
        foreach ($headers as $header) {
            if (!is_array($header) || !is_string($header['name'] ?? null) || !is_string($header['value'] ?? null)) {
                return null;
            }
            $pairs[] = ['name' => $header['name'], 'value' => $header['value']];
        }

        return $pairs;
    }

    /**
     * @return list<string>
     */
    private static function headerNames(MailSettings $settings): array
    {
        return array_map(static fn (MailHeader $header): string => $header->name, $settings->headers);
    }
}
