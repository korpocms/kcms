<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Configuration\PublicApi\ConfigurationFileError;
use Kcms\Core\Configuration\PublicApi\ConfigurationMalformed;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\ReadConfigurationFailure;
use Kcms\Features\Packages\Domain\Model\UpdateMode;
use Kcms\Features\Packages\Domain\Ports\ReadUpdateModeFailure;
use Kcms\Features\Packages\Domain\Ports\SaveUpdateModeStoreFailure;
use Kcms\Features\Packages\Domain\Ports\UpdateModeStore;
use Psr\Log\LoggerInterface;

/**
 * Keeps the update mode in config/updates.php (ADR 019), such as
 * ['mode' => 'manual']. Without the file, updates are automatic.
 */
final readonly class FileUpdateModeStore implements UpdateModeStore
{
    private const string NAME = 'updates';

    private const string KEY = 'mode';

    public function __construct(
        private ConfigurationStore $store,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function read(): ReadUpdateModeFailure|UpdateMode
    {
        $read = $this->store->read(self::NAME);
        if ($read instanceof ReadConfigurationFailure) {
            $this->logger->error('Update mode not read', ['failure' => $read]);

            return match (true) {
                $read instanceof ConfigurationFileError => ReadUpdateModeFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => ReadUpdateModeFailure::FileInvalid,
            };
        }
        $stored = $read->values[self::KEY] ?? null;
        if (null === $stored) {
            return UpdateMode::Automatic;
        }
        $mode = is_string($stored) ? UpdateMode::tryFrom($stored) : null;
        if (null === $mode) {
            $this->logger->error('Update mode not read', ['failure' => ReadUpdateModeFailure::FileInvalid]);

            return ReadUpdateModeFailure::FileInvalid;
        }

        return $mode;
    }

    #[\NoDiscard]
    public function save(UpdateMode $mode): ?SaveUpdateModeStoreFailure
    {
        $written = $this->store->write(self::NAME, [self::KEY => $mode->value]);
        if (null !== $written) {
            $this->logger->error('Update mode not written', ['failure' => $written]);

            return SaveUpdateModeStoreFailure::FileNotWritten;
        }

        return null;
    }
}
