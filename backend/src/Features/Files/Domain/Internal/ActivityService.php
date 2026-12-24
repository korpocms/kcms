<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Files\Domain\Model\ActivityAction;
use Kcms\Features\Files\Domain\Model\ActivityEntry;
use Kcms\Features\Files\Domain\Ports\ActivityRetentionFailure;
use Kcms\Features\Files\Domain\Ports\NodeStore;

/**
 * Builds the entries of the activity log (ADR 040), which expire after
 * the retention of the Files settings. The store writes them together
 * with the change they record.
 */
final readonly class ActivityService
{
    public function __construct(
        private NodeStore $store,
        private Clock $clock,
    ) {}

    /**
     * Entries made now by the account, one per path and detail.
     *
     * @param list<array{path: string, detail: array<string, array<string, string>|int|string>}> $changes
     *
     * @return ActivityEntryFailure|list<ActivityEntry>
     */
    #[\NoDiscard]
    public function entries(ActivityAction $action, array $changes, ?string $userRef): ActivityEntryFailure|array
    {
        $months = $this->store->activityRetentionMonths();
        if ($months instanceof ActivityRetentionFailure) {
            return ActivityEntryFailure::DatabaseFailed;
        }
        $now = $this->clock->now();

        try {
            $expiresAt = $now->modify(sprintf('+%d months', $months));
        } catch (\DateMalformedStringException $e) {
            throw new Unrecoverable('a whole number of months is a valid relative date', $e);
        }
        $entries = [];
        foreach ($changes as $change) {
            $id = Uuid::generate();
            if ($id instanceof GenerateUuidFailure) {
                return ActivityEntryFailure::RandomnessFailed;
            }
            $entries[] = new ActivityEntry($id, $now, $userRef, $action, $change['path'], $change['detail'], $expiresAt);
        }

        return $entries;
    }
}
