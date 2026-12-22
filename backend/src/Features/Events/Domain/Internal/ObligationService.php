<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

use Kcms\Features\Events\Domain\Model\Obligation;
use Kcms\Features\Events\Domain\Ports\DeleteObligationFailure as StoreDeleteObligationFailure;
use Kcms\Features\Events\Domain\Ports\EventStore;
use Kcms\Features\Events\Domain\Ports\FindObligationFailure;
use Kcms\Features\Events\Domain\Ports\NextObligationSortOrderFailure;
use Kcms\Features\Events\Domain\Ports\ObligationInUseFailure;
use Kcms\Features\Events\Domain\Ports\ObligationsFailure as StoreObligationsFailure;
use Kcms\Features\Events\Domain\Ports\ReorderObligationsFailure as StoreReorderObligationsFailure;
use Kcms\Features\Events\Domain\Ports\SaveObligationFailure as StoreSaveObligationFailure;

/**
 * The Verbindlichkeiten (PRD 007). One that events use stays.
 */
final readonly class ObligationService
{
    public function __construct(private EventStore $store) {}

    /**
     * @return list<Obligation>|ObligationsFailure
     */
    #[\NoDiscard]
    public function obligations(): array|ObligationsFailure
    {
        $obligations = $this->store->obligations();

        return $obligations instanceof StoreObligationsFailure ? ObligationsFailure::DatabaseFailed : $obligations;
    }

    /**
     * Creates a Verbindlichkeit at the end of the order when the ID is
     * null, otherwise changes it.
     */
    #[\NoDiscard]
    public function saveObligation(?string $id, string $displayName, string $abbreviation): Obligation|SaveObligationFailure
    {
        $sortOrder = null;
        if (null !== $id) {
            $existing = $this->store->findObligation($id);
            if ($existing instanceof FindObligationFailure) {
                return match ($existing) {
                    FindObligationFailure::NotFound => SaveObligationFailure::UnknownObligation,
                    FindObligationFailure::DatabaseFailed => SaveObligationFailure::DatabaseFailed,
                };
            }
            $sortOrder = $existing->sortOrder;
        }
        $sortOrder ??= $this->store->nextObligationSortOrder();
        if ($sortOrder instanceof NextObligationSortOrderFailure) {
            return SaveObligationFailure::DatabaseFailed;
        }
        $id ??= Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return SaveObligationFailure::RandomnessFailed;
        }
        $obligation = new Obligation($id, trim($displayName), trim($abbreviation), $sortOrder);

        return $this->store->saveObligation($obligation) instanceof StoreSaveObligationFailure ? SaveObligationFailure::DatabaseFailed : $obligation;
    }

    /**
     * Puts the Verbindlichkeiten in the order of the IDs; others follow.
     *
     * @param list<string> $ids
     */
    #[\NoDiscard]
    public function reorderObligations(array $ids): ?ReorderObligationsFailure
    {
        return $this->store->reorderObligations($ids) instanceof StoreReorderObligationsFailure ? ReorderObligationsFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function deleteObligation(string $id): ?DeleteObligationFailure
    {
        $existing = $this->store->findObligation($id);
        if ($existing instanceof FindObligationFailure) {
            return match ($existing) {
                FindObligationFailure::NotFound => DeleteObligationFailure::UnknownObligation,
                FindObligationFailure::DatabaseFailed => DeleteObligationFailure::DatabaseFailed,
            };
        }
        $inUse = $this->store->obligationInUse($id);
        if ($inUse instanceof ObligationInUseFailure) {
            return DeleteObligationFailure::DatabaseFailed;
        }
        if ($inUse) {
            return DeleteObligationFailure::InUse;
        }

        return $this->store->deleteObligation($id) instanceof StoreDeleteObligationFailure ? DeleteObligationFailure::DatabaseFailed : null;
    }
}
