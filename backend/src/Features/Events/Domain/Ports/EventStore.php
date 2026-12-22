<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Ports;

use Kcms\Features\Events\Domain\Model\Event;
use Kcms\Features\Events\Domain\Model\FeedToken;
use Kcms\Features\Events\Domain\Model\Obligation;

interface EventStore
{
    /**
     * The events that start before the end and last, with their
     * repetitions, until the start or later; a null bound does not limit.
     * Each word of the search must occur in the title, location name,
     * address, description, or dress code, ignoring case.
     *
     * @param list<string> $searchWords
     *
     * @return EventsFailure|list<Event> ordered by start
     */
    #[\NoDiscard]
    public function events(?\DateTimeImmutable $from, ?\DateTimeImmutable $to, array $searchWords): array|EventsFailure;

    #[\NoDiscard]
    public function findEvent(string $id): Event|FindEventFailure;

    #[\NoDiscard]
    public function findEventBySlug(string $slug): Event|FindEventBySlugFailure;

    #[\NoDiscard]
    public function slugTaken(string $slug): bool|SlugTakenFailure;

    /**
     * Stores the event with its skipped and cancelled dates, replacing
     * those it had.
     */
    #[\NoDiscard]
    public function saveEvent(Event $event): ?SaveEventFailure;

    #[\NoDiscard]
    public function deleteEvent(string $id): ?DeleteEventFailure;

    /**
     * @return list<Obligation>|ObligationsFailure by sort order and display name
     */
    #[\NoDiscard]
    public function obligations(): array|ObligationsFailure;

    #[\NoDiscard]
    public function findObligation(string $id): FindObligationFailure|Obligation;

    #[\NoDiscard]
    public function saveObligation(Obligation $obligation): ?SaveObligationFailure;

    /**
     * The sort order after the last Verbindlichkeit.
     */
    #[\NoDiscard]
    public function nextObligationSortOrder(): int|NextObligationSortOrderFailure;

    /**
     * Numbers the Verbindlichkeiten in the order of the IDs and moves every
     * other one behind them, keeping their order.
     *
     * @param list<string> $ids
     */
    #[\NoDiscard]
    public function reorderObligations(array $ids): ?ReorderObligationsFailure;

    #[\NoDiscard]
    public function obligationInUse(string $id): bool|ObligationInUseFailure;

    #[\NoDiscard]
    public function deleteObligation(string $id): ?DeleteObligationFailure;

    /**
     * The account whose feed token this is.
     */
    #[\NoDiscard]
    public function findFeedAccount(#[\SensitiveParameter] string $token): FindFeedAccountFailure|string;

    #[\NoDiscard]
    public function findFeedToken(string $userRef): FeedToken|FindFeedTokenFailure;

    /**
     * Stores the account's feed token, replacing the one it had.
     */
    #[\NoDiscard]
    public function saveFeedToken(FeedToken $token): ?SaveFeedTokenFailure;
}
