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
use Kcms\Features\Installation\Domain\Ports\LockSetupRecordFailure;
use Kcms\Features\Installation\Domain\Ports\ReadSetupRecordFailure;
use Kcms\Features\Installation\Domain\Ports\SetupRecordStore;
use Kcms\Features\Installation\Domain\Ports\WriteSetupRecordFailure;
use Psr\Log\LoggerInterface;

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
        private readonly LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function read(): ReadSetupRecordFailure|SetupRecord
    {
        $read = $this->store->read(self::NAME);
        if ($read instanceof ReadConfigurationFailure) {
            $this->logger->error('Setup record not read', ['failure' => $read]);

            return match (true) {
                $read instanceof ConfigurationFileError => ReadSetupRecordFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => ReadSetupRecordFailure::FileInvalid,
            };
        }
        $values = $read->values;
        if (null === $values) {
            return new SetupRecord();
        }

        $progress = SetupProgress::tryFrom(is_string($values['progress'] ?? null) ? $values['progress'] : '');
        if (null === $progress) {
            return $this->invalid('progress');
        }
        $claim = $values['claim'] ?? null;
        if (null !== $claim) {
            if (!is_array($claim) || !is_string($claim['tokenHash'] ?? null) || !is_string($claim['codeFingerprint'] ?? null)) {
                return $this->invalid('claim');
            }
            $claim = new SetupClaim($claim['tokenHash'], $claim['codeFingerprint']);
        }
        $failedCodes = $values['failedCodes'] ?? 0;
        if (!is_int($failedCodes) || $failedCodes < 0) {
            return $this->invalid('failedCodes');
        }
        $lastFailedCodeAt = $values['lastFailedCodeAt'] ?? null;
        if (null !== $lastFailedCodeAt) {
            $lastFailedCodeAt = is_string($lastFailedCodeAt) ? \DateTimeImmutable::createFromFormat(self::TIME_FORMAT, $lastFailedCodeAt) : false;
            if (false === $lastFailedCodeAt) {
                return $this->invalid('lastFailedCodeAt');
            }
        }

        return new SetupRecord($progress, $claim, $failedCodes, $lastFailedCodeAt);
    }

    #[\NoDiscard]
    public function write(SetupRecord $record): ?WriteSetupRecordFailure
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
            $this->logger->error('Setup record not written', ['failure' => $failure]);

            return WriteSetupRecordFailure::FileNotWritten;
        }

        return null;
    }

    #[\NoDiscard]
    public function exclusively(\Closure $work): mixed
    {
        if ($this->lockDepth > 0) {
            return $work();
        }

        if (!is_dir($this->configDirectory) && !@mkdir($this->configDirectory, 0o770, true) && !is_dir($this->configDirectory)) {
            $this->logger->error('Setup record not locked', ['failure' => LockSetupRecordFailure::DirectoryNotCreated, 'directory' => $this->configDirectory]);

            return LockSetupRecordFailure::DirectoryNotCreated;
        }
        $lock = @fopen($this->configDirectory.'/'.self::LOCK_FILE, 'c');
        if (false === $lock || !flock($lock, LOCK_EX)) {
            if (false !== $lock) {
                fclose($lock);
            }
            $this->logger->error('Setup record not locked', ['failure' => LockSetupRecordFailure::LockUnavailable, 'directory' => $this->configDirectory]);

            return LockSetupRecordFailure::LockUnavailable;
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

    #[\NoDiscard]
    private function invalid(string $key): ReadSetupRecordFailure
    {
        $this->logger->error('Setup record not read', ['failure' => ReadSetupRecordFailure::FileInvalid, 'entry' => $key]);

        return ReadSetupRecordFailure::FileInvalid;
    }
}
