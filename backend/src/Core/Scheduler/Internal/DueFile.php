<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\ReadConfigurationFailure;
use Kcms\Core\Configuration\PublicApi\WriteConfigurationFailure;

/**
 * The one timestamp that the due check of every request reads (ADR 033):
 * the time the next job is due, cached in tmp/scheduler.php of the data
 * directory with the fingerprint of the jobs it was computed for and the
 * time cron last ran. The job states in the database stay authoritative;
 * a missing or unreadable file only makes work due.
 */
final class DueFile
{
    private const string NAME = 'scheduler';

    /** @var null|array{nextDueAt: int, jobs: string, cronSeenAt: null|int} */
    private ?array $cached = null;

    private bool $read = false;

    public function __construct(private readonly ConfigurationStore $store) {}

    /**
     * @return null|array{nextDueAt: int, jobs: string, cronSeenAt: null|int}
     */
    public function read(): ?array
    {
        if (!$this->read) {
            $this->cached = $this->load();
            $this->read = true;
        }

        return $this->cached;
    }

    #[\NoDiscard]
    public function write(int $nextDueAt, string $jobs, ?int $cronSeenAt): ?WriteDueFileFailure
    {
        $this->cached = ['nextDueAt' => $nextDueAt, 'jobs' => $jobs, 'cronSeenAt' => $cronSeenAt];
        $this->read = true;

        return match ($this->store->write(self::NAME, $this->cached)) {
            null => null,
            WriteConfigurationFailure::DirectoryNotCreated => WriteDueFileFailure::DirectoryNotCreated,
            WriteConfigurationFailure::RandomnessUnavailable => WriteDueFileFailure::RandomnessUnavailable,
            WriteConfigurationFailure::TemporaryFileNotWritten => WriteDueFileFailure::TemporaryFileNotWritten,
            WriteConfigurationFailure::FileNotReplaced => WriteDueFileFailure::FileNotReplaced,
        };
    }

    /**
     * @return null|array{nextDueAt: int, jobs: string, cronSeenAt: null|int}
     */
    private function load(): ?array
    {
        $read = $this->store->read(self::NAME);
        if ($read instanceof ReadConfigurationFailure) {
            return null;
        }
        $values = $read->values;
        $nextDueAt = $values['nextDueAt'] ?? null;
        $jobs = $values['jobs'] ?? null;
        $cronSeenAt = $values['cronSeenAt'] ?? null;
        if (!is_int($nextDueAt) || !is_string($jobs) || (null !== $cronSeenAt && !is_int($cronSeenAt))) {
            return null;
        }

        return ['nextDueAt' => $nextDueAt, 'jobs' => $jobs, 'cronSeenAt' => $cronSeenAt];
    }
}
