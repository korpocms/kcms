<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Events\Domain\Extensions\FurtherEntries;
use Kcms\Features\Events\Domain\Extensions\FurtherEntriesFailure;
use Kcms\Features\Events\Domain\Extensions\FurtherEntry;
use Kcms\Features\Events\Domain\Model\Event;
use Kcms\Features\Events\Domain\Model\FeedAccess;
use Kcms\Features\Events\Domain\Model\FeedToken;
use Kcms\Features\Events\Domain\Ports\EventsFailure as StoreEventsFailure;
use Kcms\Features\Events\Domain\Ports\EventStore;
use Kcms\Features\Events\Domain\Ports\FindFeedAccountFailure;
use Kcms\Features\Events\Domain\Ports\FindFeedTokenFailure;
use Kcms\Features\Events\Domain\Ports\SaveFeedTokenFailure;
use Random\RandomException;

/**
 * The calendar feeds, the calendar on devices, and the personal feed
 * tokens (ADR 038). A token is
 * 32 random bytes in base64url. It is stored so its account can see it
 * again, and it is never logged.
 */
final readonly class FeedService
{
    /** A token in the alphabet base64url writes for 32 bytes. */
    private const string TOKEN = '/^[A-Za-z0-9_-]{43}$/D';

    public function __construct(
        private EventStore $store,
        private Clock $clock,
    ) {}

    /**
     * The feed of the events from one year back onward that the caller
     * sees, with the dates of other features.
     *
     * @param \Closure(Event): bool $sees    whether the caller sees the event
     * @param ?FurtherEntries       $further null for an anonymous principal, who gets events only
     */
    #[\NoDiscard]
    public function feed(\Closure $sees, ?FurtherEntries $further): FeedFailure|string
    {
        $now = $this->clock->now();
        $events = $this->events($sees, $now);
        if (null === $events) {
            return FeedFailure::DatabaseFailed;
        }
        $entries = self::furtherEvents($further);

        return null === $entries ? FeedFailure::FurtherEntriesFailed : Calendar::feed(self::byStart([...$events, ...$entries]), $now);
    }

    /**
     * The events of the feed one by one, for the calendar on devices.
     *
     * @param \Closure(Event): bool $sees    whether the caller sees the event
     * @param ?FurtherEntries       $further as for the feed
     *
     * @return CalendarFailure|list<Event>
     */
    #[\NoDiscard]
    public function calendar(\Closure $sees, ?FurtherEntries $further): array|CalendarFailure
    {
        $events = $this->events($sees, $this->clock->now());
        if (null === $events) {
            return CalendarFailure::DatabaseFailed;
        }
        $entries = self::furtherEvents($further);

        return null === $entries ? CalendarFailure::FurtherEntriesFailed : self::byStart([...$events, ...$entries]);
    }

    /**
     * The account whose feed token this is.
     */
    #[\NoDiscard]
    public function feedAccount(#[\SensitiveParameter] string $token): FeedAccountFailure|string
    {
        if (1 !== preg_match(self::TOKEN, $token)) {
            return FeedAccountFailure::UnknownToken;
        }
        $account = $this->store->findFeedAccount($token);
        if ($account instanceof FindFeedAccountFailure) {
            return match ($account) {
                FindFeedAccountFailure::NotFound => FeedAccountFailure::UnknownToken,
                FindFeedAccountFailure::DatabaseFailed => FeedAccountFailure::DatabaseFailed,
            };
        }

        return $account;
    }

    /**
     * The account's feed, created with its token on first use.
     */
    #[\NoDiscard]
    public function openFeed(string $userRef): FeedAccess|OpenFeedFailure
    {
        $token = $this->store->findFeedToken($userRef);
        if ($token instanceof FeedToken) {
            return new FeedAccess($token->token, $token->createdAt);
        }
        if (FindFeedTokenFailure::DatabaseFailed === $token) {
            return OpenFeedFailure::DatabaseFailed;
        }
        $created = $this->issue($userRef);
        if ($created instanceof RenewFeedFailure) {
            return match ($created) {
                RenewFeedFailure::RandomnessFailed => OpenFeedFailure::RandomnessFailed,
                RenewFeedFailure::DatabaseFailed => OpenFeedFailure::DatabaseFailed,
            };
        }

        return $created;
    }

    /**
     * Replaces the account's feed token at once.
     */
    #[\NoDiscard]
    public function renewFeed(string $userRef): FeedAccess|RenewFeedFailure
    {
        return $this->issue($userRef);
    }

    /**
     * The events from one year back onward that the caller sees, or null
     * if they could not be read.
     *
     * @param \Closure(Event): bool $sees
     *
     * @return null|list<Event>
     */
    private function events(\Closure $sees, \DateTimeImmutable $now): ?array
    {
        $events = $this->store->events(Calendar::plusDays($now, -365), null, []);

        return $events instanceof StoreEventsFailure ? null : array_values(array_filter($events, $sees));
    }

    /**
     * The dates of other features as events, or null if they could not be
     * read.
     *
     * @return null|list<Event>
     */
    private static function furtherEvents(?FurtherEntries $further): ?array
    {
        $entries = null === $further ? [] : $further->entries();

        return $entries instanceof FurtherEntriesFailure ? null : array_map(self::eventOf(...), $entries);
    }

    /**
     * The entry as an internal event, so the calendar writes it by the
     * same rules. It has no page and no Verbindlichkeit here, and nothing
     * stores it.
     */
    private static function eventOf(FurtherEntry $entry): Event
    {
        $utc = new \DateTimeZone('UTC');
        // An all-day event holds its days at midnight UTC.
        $stored = static fn (\DateTimeImmutable $time): \DateTimeImmutable => $entry->allDay ? Calendar::day(Calendar::dayOf($time), $utc) : $time;

        return new Event(
            $entry->id,
            $entry->title,
            '',
            $entry->location,
            '',
            $entry->dressCode,
            $stored($entry->startsAt),
            $stored($entry->endsAt),
            $entry->allDay,
            false,
            '',
            '',
            $entry->isCancelled ? $entry->updatedAt : null,
            null,
            [],
            [],
            $entry->sequence,
            $entry->createdAt,
            $entry->updatedAt,
        );
    }

    /**
     * @param list<Event> $events
     *
     * @return list<Event>
     */
    private static function byStart(array $events): array
    {
        usort($events, static fn (Event $one, Event $other): int => $one->startsAt <=> $other->startsAt);

        return $events;
    }

    #[\NoDiscard]
    private function issue(string $userRef): FeedAccess|RenewFeedFailure
    {
        try {
            $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
        } catch (RandomException) {
            return RenewFeedFailure::RandomnessFailed;
        }
        $createdAt = $this->clock->now();
        if ($this->store->saveFeedToken(new FeedToken($userRef, $token, $createdAt)) instanceof SaveFeedTokenFailure) {
            return RenewFeedFailure::DatabaseFailed;
        }

        return new FeedAccess($token, $createdAt);
    }
}
