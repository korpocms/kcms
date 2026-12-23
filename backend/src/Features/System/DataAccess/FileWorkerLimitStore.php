<?php

declare(strict_types=1);

namespace Kcms\Features\System\DataAccess;

use Kcms\Core\Configuration\PublicApi\ConfigurationFileError;
use Kcms\Core\Configuration\PublicApi\ConfigurationMalformed;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\ReadConfigurationFailure;
use Kcms\Features\System\Domain\Model\WorkerLimit;
use Kcms\Features\System\Domain\Model\WorkerLimitLookup;
use Kcms\Features\System\Domain\Ports\ReadWorkerLimitFailure;
use Kcms\Features\System\Domain\Ports\SaveWorkerLimitStoreFailure;
use Kcms\Features\System\Domain\Ports\WorkerLimitStore;
use Psr\Log\LoggerInterface;

/**
 * Keeps the worker limit in config/performance.php (ADR 019, ADR 045),
 * as ['workerLimit' => 4]. Without a limit, the file does not exist.
 */
final readonly class FileWorkerLimitStore implements WorkerLimitStore
{
    private const string NAME = 'performance';

    private const string KEY = 'workerLimit';

    public function __construct(
        private ConfigurationStore $store,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function read(): ReadWorkerLimitFailure|WorkerLimitLookup
    {
        $read = $this->store->read(self::NAME);
        if ($read instanceof ReadConfigurationFailure) {
            $this->logger->error('Worker limit not read', ['failure' => $read]);

            return match (true) {
                $read instanceof ConfigurationFileError => ReadWorkerLimitFailure::FileUnreadable,
                $read instanceof ConfigurationMalformed => ReadWorkerLimitFailure::FileInvalid,
            };
        }
        $workers = $read->values[self::KEY] ?? null;
        if (null === $workers) {
            return new WorkerLimitLookup(null);
        }
        if (!is_int($workers) || !WorkerLimit::isValid($workers)) {
            $this->logger->error('Worker limit not read', ['failure' => ReadWorkerLimitFailure::FileInvalid]);

            return ReadWorkerLimitFailure::FileInvalid;
        }

        return new WorkerLimitLookup($workers);
    }

    #[\NoDiscard]
    public function save(?int $workers): ?SaveWorkerLimitStoreFailure
    {
        if (null === $workers) {
            $deleted = $this->store->delete(self::NAME);
            if (null !== $deleted) {
                $this->logger->error('Worker limit not removed', ['failure' => $deleted]);

                return SaveWorkerLimitStoreFailure::FileNotDeleted;
            }

            return null;
        }
        $written = $this->store->write(self::NAME, [self::KEY => $workers]);
        if (null !== $written) {
            $this->logger->error('Worker limit not written', ['failure' => $written]);

            return SaveWorkerLimitStoreFailure::FileNotWritten;
        }

        return null;
    }
}
