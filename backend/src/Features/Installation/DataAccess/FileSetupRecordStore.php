<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\DataAccess;

use Kcms\Core\Configuration\PublicApi\ConfigurationFileError;
use Kcms\Core\Configuration\PublicApi\ConfigurationMalformed;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\ReadConfigurationFailure;
use Kcms\Features\Installation\Domain\Model\SetupClaim;
use Kcms\Features\Installation\Domain\Model\SetupProgress;
use Kcms\Features\Installation\Domain\Model\SetupRecord;
use Kcms\Features\Installation\Domain\Ports\SetupRecordStore;

/**
 * Keeps the setup record in config/installation.php (ADR 019). A lock
 * file next to it serializes the setup steps of concurrent requests.
 */
final class FileSetupRecordStore implements SetupRecordStore
{
    private const string NAME = 'installation';

    private const string LOCK_FILE = '.installation.lock';

    private const string TIME_FORMAT = \DateTimeInterface::ATOM;

    private int $lockDepth = 0;

    public function __construct(
        private readonly ConfigurationStore $store,
        private readonly string $configDirectory,
    ) {}

    public function read(): SetupRecord
    {
        $read = $this->store->read(self::NAME);
        if ($read instanceof ReadConfigurationFailure) {
            // Transitional (ADR 036): Features/Installation is migrated in a later slice.
            throw match (true) {
                $read instanceof ConfigurationFileError => new \RuntimeException('Cannot read the configuration file installation.php.'),
                $read instanceof ConfigurationMalformed => new \UnexpectedValueException(sprintf('Invalid configuration file installation.php: %s at line %d.', $read->error->name, $read->line)),
            };
        }
        $values = $read->values;
        if (null === $values) {
            return new SetupRecord();
        }

        $progress = SetupProgress::tryFrom(is_string($values['progress'] ?? null) ? $values['progress'] : '') ?? throw self::invalid('progress');
        $claim = $values['claim'] ?? null;
        if (null !== $claim) {
            if (!is_array($claim) || !is_string($claim['tokenHash'] ?? null) || !is_string($claim['codeFingerprint'] ?? null)) {
                throw self::invalid('claim');
            }
            $claim = new SetupClaim($claim['tokenHash'], $claim['codeFingerprint']);
        }
        $failedCodes = $values['failedCodes'] ?? 0;
        if (!is_int($failedCodes) || $failedCodes < 0) {
            throw self::invalid('failedCodes');
        }
        $lastFailedCodeAt = $values['lastFailedCodeAt'] ?? null;
        if (null !== $lastFailedCodeAt) {
            $lastFailedCodeAt = is_string($lastFailedCodeAt) ? \DateTimeImmutable::createFromFormat(self::TIME_FORMAT, $lastFailedCodeAt) : false;
            if (false === $lastFailedCodeAt) {
                throw self::invalid('lastFailedCodeAt');
            }
        }

        return new SetupRecord($progress, $claim, $failedCodes, $lastFailedCodeAt);
    }

    public function write(SetupRecord $record): void
    {
        $failure = $this->store->write(self::NAME, [
            'progress' => $record->progress->value,
            'claim' => null === $record->claim ? null : [
                'tokenHash' => $record->claim->tokenHash,
                'codeFingerprint' => $record->claim->codeFingerprint,
            ],
            'failedCodes' => $record->failedCodes,
            'lastFailedCodeAt' => $record->lastFailedCodeAt?->format(self::TIME_FORMAT),
        ]);
        if (null !== $failure) {
            // Transitional (ADR 036): Features/Installation is migrated in a later slice.
            throw new \RuntimeException(sprintf('Cannot write the configuration file installation.php: %s.', $failure->name));
        }
    }

    public function exclusively(\Closure $work): mixed
    {
        if ($this->lockDepth > 0) {
            return $work();
        }

        if (!is_dir($this->configDirectory) && !@mkdir($this->configDirectory, 0o770, true) && !is_dir($this->configDirectory)) {
            throw new \RuntimeException(sprintf('Cannot create the directory %s.', $this->configDirectory));
        }
        $lock = @fopen($this->configDirectory.'/'.self::LOCK_FILE, 'c');
        if (false === $lock || !flock($lock, LOCK_EX)) {
            throw new \RuntimeException('Cannot lock the setup record.');
        }
        ++$this->lockDepth;

        try {
            return $work();
        } finally {
            --$this->lockDepth;
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }

    private static function invalid(string $key): \UnexpectedValueException
    {
        return new \UnexpectedValueException(sprintf('The configuration file %s.php has no valid "%s" entry.', self::NAME, $key));
    }
}
