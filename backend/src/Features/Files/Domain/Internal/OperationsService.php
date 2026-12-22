<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Files\Domain\Model\ActivityCursor;
use Kcms\Features\Files\Domain\Model\RootSize;
use Kcms\Features\Files\Domain\Ports\ExistingIdsFailure;
use Kcms\Features\Files\Domain\Ports\FileBytes;
use Kcms\Features\Files\Domain\Ports\NodeStore;
use Kcms\Features\Files\Domain\Ports\ReadActivityFailure;
use Kcms\Features\Files\Domain\Ports\StoredBytesFailure;
use Psr\Log\LoggerInterface;

/**
 * The work of files.manage and of the scheduler (ADR 040): the activity
 * log, the storage used, and the sweep of bytes without a node.
 */
final readonly class OperationsService
{
    /** The entries of one page of the activity log. */
    public const int ACTIVITY_PAGE = 50;

    /**
     * How old bytes without a node must be before the sweep deletes them:
     * an upload stores its bytes before it inserts its row.
     */
    public const string SWEEP_GRACE = '-1 day';

    /** The IDs the sweep looks up at once. */
    private const int SWEEP_BATCH = 500;

    public function __construct(
        private NodeStore $store,
        private FileBytes $bytes,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    /**
     * A page of the activity log, newest first, after the cursor of the
     * previous page.
     */
    #[\NoDiscard]
    public function activity(?string $cursor): ActivityFailure|ActivityPage
    {
        $after = null;
        if (null !== $cursor) {
            $after = ActivityCursor::parse($cursor);
            if (null === $after) {
                return ActivityFailure::InvalidCursor;
            }
        }
        $entries = $this->store->activity($after, $this->clock->now(), self::ACTIVITY_PAGE + 1);
        if ($entries instanceof ReadActivityFailure) {
            return ActivityFailure::DatabaseFailed;
        }
        $more = count($entries) > self::ACTIVITY_PAGE;
        $entries = array_slice($entries, 0, self::ACTIVITY_PAGE);
        $last = $entries[count($entries) - 1] ?? null;

        return new ActivityPage($entries, $more && null !== $last ? ActivityCursor::after($last) : null);
    }

    /**
     * @return null|list<RootSize> null if the database failed, which is logged
     */
    public function rootSizes(): ?array
    {
        $sizes = $this->store->rootSizes();

        return is_array($sizes) ? $sizes : null;
    }

    /**
     * How many months entries of the activity log are kept, or null if
     * the database failed, which is logged.
     */
    public function retentionMonths(): ?int
    {
        $months = $this->store->activityRetentionMonths();

        return is_int($months) ? $months : null;
    }

    /**
     * @return bool false if the database failed, which is logged
     */
    public function saveRetentionMonths(int $months): bool
    {
        return null === $this->store->saveActivityRetentionMonths($months);
    }

    public function freeBytes(): ?int
    {
        return $this->bytes->freeBytes();
    }

    /**
     * Deletes stored bytes whose node no longer exists and that are older
     * than the grace period: those of a deletion whose bytes could not be
     * removed, or of an upload whose row was never written.
     *
     * @param \Closure(): bool $exhausted whether the time of the run is used up
     *
     * @return bool|SweepFailure true when done, false when the time ran out first
     */
    #[\NoDiscard]
    public function sweep(\Closure $exhausted): bool|SweepFailure
    {
        $stored = $this->bytes->stored();
        if ($stored instanceof StoredBytesFailure) {
            return SweepFailure::StorageFailed;
        }
        $cutoff = $this->clock->now()->modify(self::SWEEP_GRACE);
        $old = array_keys(array_filter($stored, static fn (\DateTimeImmutable $written): bool => $written < $cutoff));
        foreach (array_chunk(array_map(strval(...), $old), self::SWEEP_BATCH) as $batch) {
            if ($exhausted()) {
                return false;
            }
            $existing = $this->store->existingIds($batch);
            if ($existing instanceof ExistingIdsFailure) {
                return SweepFailure::DatabaseFailed;
            }
            foreach (array_diff($batch, $existing) as $orphan) {
                if (null === $this->bytes->delete($orphan)) {
                    $this->logger->info('Bytes without a node deleted', ['node' => $orphan]);
                }
            }
        }

        return true;
    }
}
