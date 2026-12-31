<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\ReadConfigurationFailure;
use Psr\Log\LoggerInterface;

/**
 * The jobs that the next run starts, due or not (ADR 033), in
 * tmp/scheduler-requested.php of the data directory. The file is apart
 * from the due file, because a run that holds the lock overwrites that
 * one when it ends, and would forget a job requested meanwhile.
 *
 * A file that cannot be written or deleted is logged here: the job then
 * runs at its due time, or once more than needed.
 */
final readonly class RequestedJobs
{
    private const string NAME = 'scheduler-requested';

    public function __construct(
        private ConfigurationStore $store,
        private LoggerInterface $logger,
    ) {}

    public function add(string $jobId): void
    {
        $failure = $this->store->write(self::NAME, [...$this->ids(), $jobId]);
        if (null !== $failure) {
            $this->logger->error('Requested job not stored', ['job' => $jobId, 'failure' => $failure]);
        }
    }

    public function exist(): bool
    {
        return [] !== $this->ids();
    }

    /**
     * Returns the IDs and forgets them. Call it before the jobs run, so a
     * job requested while they run waits for the run after.
     *
     * @return list<string>
     */
    public function take(): array
    {
        $ids = $this->ids();
        $failure = $this->store->delete(self::NAME);
        if (null !== $failure) {
            $this->logger->error('Requested jobs not deleted', ['failure' => $failure]);
        }

        return $ids;
    }

    /**
     * @return list<string> none if the file is missing or unreadable
     */
    private function ids(): array
    {
        $read = $this->store->read(self::NAME);

        return $read instanceof ReadConfigurationFailure ? [] : array_values(array_filter($read->values ?? [], is_string(...)));
    }
}
