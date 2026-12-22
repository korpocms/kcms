<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Events\Fakes;

use Kcms\Features\Events\Domain\Model\Event;
use Kcms\Features\Events\Domain\Model\FeedToken;
use Kcms\Features\Events\Domain\Model\Obligation;
use Kcms\Features\Events\Domain\Ports\DeleteEventFailure;
use Kcms\Features\Events\Domain\Ports\DeleteObligationFailure;
use Kcms\Features\Events\Domain\Ports\EventsFailure;
use Kcms\Features\Events\Domain\Ports\EventStore;
use Kcms\Features\Events\Domain\Ports\FindEventBySlugFailure;
use Kcms\Features\Events\Domain\Ports\FindEventFailure;
use Kcms\Features\Events\Domain\Ports\FindFeedAccountFailure;
use Kcms\Features\Events\Domain\Ports\FindFeedTokenFailure;
use Kcms\Features\Events\Domain\Ports\FindObligationFailure;
use Kcms\Features\Events\Domain\Ports\NextObligationSortOrderFailure;
use Kcms\Features\Events\Domain\Ports\ObligationInUseFailure;
use Kcms\Features\Events\Domain\Ports\ObligationsFailure;
use Kcms\Features\Events\Domain\Ports\ReorderObligationsFailure;
use Kcms\Features\Events\Domain\Ports\SaveEventFailure;
use Kcms\Features\Events\Domain\Ports\SaveFeedTokenFailure;
use Kcms\Features\Events\Domain\Ports\SaveObligationFailure;
use Kcms\Features\Events\Domain\Ports\SlugTakenFailure;

/**
 * The events, Verbindlichkeiten, and feed tokens in memory. It ignores
 * ranges and searches.
 */
final class InMemoryEventStore implements EventStore
{
    /** @var array<string, Event> */
    public array $events = [];

    /** @var array<string, Obligation> */
    public array $obligations = [];

    /** @var array<string, array{FeedToken, string}> token and hash by account */
    public array $feedTokens = [];

    /** While true, every call fails as if the database were unreachable. */
    public bool $unavailable = false;

    public function __construct()
    {
        $this->obligations['o-1'] = new Obligation('o-1', 'offiziell', 'o', 0);
    }

    #[\NoDiscard]
    public function events(?\DateTimeImmutable $from, ?\DateTimeImmutable $to, array $searchWords): array|EventsFailure
    {
        if ($this->unavailable) {
            return EventsFailure::DatabaseFailed;
        }

        return array_values($this->events);
    }

    #[\NoDiscard]
    public function findEvent(string $id): Event|FindEventFailure
    {
        if ($this->unavailable) {
            return FindEventFailure::DatabaseFailed;
        }

        return $this->events[$id] ?? FindEventFailure::NotFound;
    }

    #[\NoDiscard]
    public function findEventBySlug(string $slug): Event|FindEventBySlugFailure
    {
        if ($this->unavailable) {
            return FindEventBySlugFailure::DatabaseFailed;
        }

        return array_find($this->events, static fn (Event $event): bool => $event->slug === $slug) ?? FindEventBySlugFailure::NotFound;
    }

    #[\NoDiscard]
    public function slugTaken(string $slug): bool|SlugTakenFailure
    {
        if ($this->unavailable) {
            return SlugTakenFailure::DatabaseFailed;
        }

        return [] !== array_filter($this->events, static fn (Event $event): bool => $event->slug === $slug);
    }

    #[\NoDiscard]
    public function saveEvent(Event $event): ?SaveEventFailure
    {
        if ($this->unavailable) {
            return SaveEventFailure::DatabaseFailed;
        }

        $this->events[$event->id] = $event;

        return null;
    }

    #[\NoDiscard]
    public function deleteEvent(string $id): ?DeleteEventFailure
    {
        if ($this->unavailable) {
            return DeleteEventFailure::DatabaseFailed;
        }

        unset($this->events[$id]);

        return null;
    }

    #[\NoDiscard]
    public function obligations(): array|ObligationsFailure
    {
        if ($this->unavailable) {
            return ObligationsFailure::DatabaseFailed;
        }

        return array_values($this->obligations);
    }

    #[\NoDiscard]
    public function findObligation(string $id): FindObligationFailure|Obligation
    {
        if ($this->unavailable) {
            return FindObligationFailure::DatabaseFailed;
        }

        return $this->obligations[$id] ?? FindObligationFailure::NotFound;
    }

    #[\NoDiscard]
    public function saveObligation(Obligation $obligation): ?SaveObligationFailure
    {
        if ($this->unavailable) {
            return SaveObligationFailure::DatabaseFailed;
        }

        $this->obligations[$obligation->id] = $obligation;

        return null;
    }

    #[\NoDiscard]
    public function nextObligationSortOrder(): int|NextObligationSortOrderFailure
    {
        if ($this->unavailable) {
            return NextObligationSortOrderFailure::DatabaseFailed;
        }

        return count($this->obligations);
    }

    #[\NoDiscard]
    public function reorderObligations(array $ids): ?ReorderObligationsFailure
    {
        if ($this->unavailable) {
            return ReorderObligationsFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function obligationInUse(string $id): bool|ObligationInUseFailure
    {
        if ($this->unavailable) {
            return ObligationInUseFailure::DatabaseFailed;
        }

        return [] !== array_filter($this->events, static fn (Event $event): bool => $event->obligationId === $id);
    }

    #[\NoDiscard]
    public function deleteObligation(string $id): ?DeleteObligationFailure
    {
        if ($this->unavailable) {
            return DeleteObligationFailure::DatabaseFailed;
        }

        unset($this->obligations[$id]);

        return null;
    }

    #[\NoDiscard]
    public function findFeedAccount(string $tokenHash): FindFeedAccountFailure|string
    {
        if ($this->unavailable) {
            return FindFeedAccountFailure::DatabaseFailed;
        }

        foreach ($this->feedTokens as $userRef => [, $hash]) {
            if ($hash === $tokenHash) {
                return $userRef;
            }
        }

        return FindFeedAccountFailure::NotFound;
    }

    #[\NoDiscard]
    public function findFeedToken(string $userRef): FeedToken|FindFeedTokenFailure
    {
        if ($this->unavailable) {
            return FindFeedTokenFailure::DatabaseFailed;
        }

        return $this->feedTokens[$userRef][0] ?? FindFeedTokenFailure::NotFound;
    }

    #[\NoDiscard]
    public function saveFeedToken(FeedToken $token, string $tokenHash): ?SaveFeedTokenFailure
    {
        if ($this->unavailable) {
            return SaveFeedTokenFailure::DatabaseFailed;
        }

        $this->feedTokens[$token->userRef] = [$token, $tokenHash];

        return null;
    }
}
