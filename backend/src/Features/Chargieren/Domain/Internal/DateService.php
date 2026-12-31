<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Features\Chargieren\Domain\Model\ChargierenDate;
use Kcms\Features\Chargieren\Domain\Model\DateDraft;
use Kcms\Features\Chargieren\Domain\Model\ListedDate;
use Kcms\Features\Chargieren\Domain\Model\Visit;
use Kcms\Features\Chargieren\Domain\Ports\AddDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\AddParticipantsFailure as StoreAddParticipantsFailure;
use Kcms\Features\Chargieren\Domain\Ports\ChangeDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\DateStore;
use Kcms\Features\Chargieren\Domain\Ports\DeleteDateFailure as StoreDeleteDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\FindDateBySlugFailure;
use Kcms\Features\Chargieren\Domain\Ports\FindDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\ForgetParticipantFailure;
use Kcms\Features\Chargieren\Domain\Ports\IsHostFailure as StoreIsHostFailure;
use Kcms\Features\Chargieren\Domain\Ports\ListDatesFailure;
use Kcms\Features\Chargieren\Domain\Ports\OwnDatesFailure as StoreOwnDatesFailure;
use Kcms\Features\Chargieren\Domain\Ports\ParticipantsFailure as StoreParticipantsFailure;
use Kcms\Features\Chargieren\Domain\Ports\RemoveParticipantFailure as StoreRemoveParticipantFailure;
use Kcms\Features\Chargieren\Domain\Ports\SlugTakenFailure;
use Kcms\Features\Chargieren\Domain\Ports\SpanFailure as StoreSpanFailure;
use Kcms\Features\Chargieren\Domain\Ports\VisitsFailure as StoreVisitsFailure;

/**
 * Chargiertermine and who takes part in them (PRD 016). Every change of a
 * date increments its sequence, so subscribed calendars replace their
 * copy (ADR 038); who takes part does not change the date.
 */
final readonly class DateService
{
    public function __construct(
        private DateStore $store,
        private Clock $clock,
    ) {}

    #[\NoDiscard]
    public function dateBySlug(string $slug): ChargierenDate|DateBySlugFailure
    {
        $date = $this->store->findDateBySlug($slug);
        if ($date instanceof FindDateBySlugFailure) {
            return match ($date) {
                FindDateBySlugFailure::NotFound => DateBySlugFailure::UnknownDate,
                FindDateBySlugFailure::DatabaseFailed => DateBySlugFailure::DatabaseFailed,
            };
        }

        return $date;
    }

    /**
     * The IDs of the members who take part in the date.
     *
     * @return list<string>|ParticipantsFailure
     */
    #[\NoDiscard]
    public function participants(string $id): array|ParticipantsFailure
    {
        $participants = $this->store->participants($id);

        return $participants instanceof StoreParticipantsFailure ? ParticipantsFailure::DatabaseFailed : $participants;
    }

    /**
     * The dates from the day $from to before the day $to, both in the form
     * YYYY-MM-DD in the instance's time zone, by start.
     *
     * @param null|string $memberId the member asking, for whom each date says whether they take part
     *
     * @return DatesFailure|list<ListedDate>
     */
    #[\NoDiscard]
    public function dates(string $from, string $to, ?string $memberId): array|DatesFailure
    {
        // All-day dates are stored without a zone, so their days differ.
        $utc = new \DateTimeZone('UTC');
        $zone = InstanceTimeZone::zone();
        $dates = $this->store->listDates(Calendar::midnight($from, $zone), Calendar::midnight($to, $zone), Calendar::midnight($from, $utc), Calendar::midnight($to, $utc), $memberId);
        if ($dates instanceof ListDatesFailure) {
            return DatesFailure::DatabaseFailed;
        }
        usort($dates, static fn (ListedDate $a, ListedDate $b): int => [Calendar::startsAt($a->date), $a->date->name, $a->date->id] <=> [Calendar::startsAt($b->date), $b->date->name, $b->date->id]);

        return $dates;
    }

    /**
     * The days of the first and the last of all dates, in the form
     * YYYY-MM-DD; none without any.
     *
     * @return list<string>|SpanFailure
     */
    #[\NoDiscard]
    public function span(): array|SpanFailure
    {
        $span = $this->store->span();
        if ($span instanceof StoreSpanFailure) {
            return SpanFailure::DatabaseFailed;
        }
        $days = [];
        foreach ([$span->firstTimed, $span->lastTimed] as $time) {
            if (null !== $time) {
                $days[] = Calendar::dayOf($time);
            }
        }
        foreach ([$span->firstAllDay, $span->lastAllDay] as $day) {
            if (null !== $day) {
                $days[] = $day->format('Y-m-d');
            }
        }

        return [] === $days ? [] : [min($days), max($days)];
    }

    /**
     * Creates the date when the draft has no ID, otherwise changes it. The
     * slug is generated once, on creation.
     *
     * @param list<string> $hostIds the organizations to choose the host from
     */
    #[\NoDiscard]
    public function saveDate(DateDraft $draft, array $hostIds): ChargierenDate|SaveDateFailure
    {
        $existing = null;
        if (null !== $draft->id) {
            $existing = $this->store->findDate($draft->id);
            if ($existing instanceof FindDateFailure) {
                return match ($existing) {
                    FindDateFailure::NotFound => SaveDateFailure::UnknownDate,
                    FindDateFailure::DatabaseFailed => SaveDateFailure::DatabaseFailed,
                };
            }
        }
        $name = trim($draft->name);
        if ('' === $name) {
            return SaveDateFailure::NameMissing;
        }
        if (null !== $draft->hostId && !in_array($draft->hostId, $hostIds, true)) {
            return SaveDateFailure::UnknownHost;
        }
        $day = Calendar::dayOf($draft->startsAt);
        $id = $existing->id ?? Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return SaveDateFailure::RandomnessFailed;
        }
        $slug = $existing->slug ?? $this->freeSlug(Slug::of($day, $name));
        if ($slug instanceof SlugTakenFailure) {
            return SaveDateFailure::DatabaseFailed;
        }
        $utc = new \DateTimeZone('UTC');
        $now = $this->clock->now();
        $date = new ChargierenDate(
            $id,
            $slug,
            $name,
            $draft->isAllDay ? Calendar::midnight($day, $utc) : $draft->startsAt->setTimezone($utc),
            $draft->isAllDay,
            trim($draft->location),
            trim($draft->dressCode),
            $draft->hostId,
            $draft->isCancelled ? ($existing->cancelledAt ?? $now) : null,
            null === $existing ? 0 : $existing->sequence + 1,
            $existing->createdAt ?? $now,
            $now,
        );
        $failure = null === $existing ? $this->store->addDate($date) : $this->store->changeDate($date);

        return $failure instanceof AddDateFailure || $failure instanceof ChangeDateFailure ? SaveDateFailure::DatabaseFailed : $date;
    }

    /**
     * Deletes the date with its participants.
     */
    #[\NoDiscard]
    public function deleteDate(string $id): ?DeleteDateFailure
    {
        $date = $this->store->findDate($id);
        if ($date instanceof FindDateFailure) {
            return match ($date) {
                FindDateFailure::NotFound => DeleteDateFailure::UnknownDate,
                FindDateFailure::DatabaseFailed => DeleteDateFailure::DatabaseFailed,
            };
        }

        return $this->store->deleteDate($id) instanceof StoreDeleteDateFailure ? DeleteDateFailure::DatabaseFailed : null;
    }

    /**
     * Every date the organization hosts, cancelled ones too, newest first.
     *
     * @return list<Visit>|VisitsFailure
     */
    #[\NoDiscard]
    public function visits(string $hostId): array|VisitsFailure
    {
        $visits = $this->store->visits($hostId);

        return $visits instanceof StoreVisitsFailure ? VisitsFailure::DatabaseFailed : $visits;
    }

    /**
     * The dates the member takes part in, cancelled ones too, by start,
     * from the day one year back onward, as far as the feed of the events
     * reaches (ADR 038).
     *
     * @return list<ChargierenDate>|OwnDatesFailure
     */
    #[\NoDiscard]
    public function ownDates(string $memberId): array|OwnDatesFailure
    {
        $firstDay = Calendar::dayOf($this->clock->now()->modify('-365 days'));
        $dates = $this->store->ownDates($memberId, Calendar::midnight($firstDay, InstanceTimeZone::zone()), Calendar::midnight($firstDay, new \DateTimeZone('UTC')));

        return $dates instanceof StoreOwnDatesFailure ? OwnDatesFailure::DatabaseFailed : $dates;
    }

    /**
     * Whether any date, also a cancelled or past one, names the
     * organization as its host.
     */
    #[\NoDiscard]
    public function isHost(string $organizationId): bool|IsHostFailure
    {
        $isHost = $this->store->isHost($organizationId);

        return $isHost instanceof StoreIsHostFailure ? IsHostFailure::DatabaseFailed : $isHost;
    }

    /**
     * Adds the members to those who take part in the date, all or none,
     * unless it is cancelled. Who takes part already stays.
     *
     * @param list<string> $memberIds
     */
    #[\NoDiscard]
    public function addParticipants(string $id, array $memberIds): AddParticipantsFailure|ChargierenDate
    {
        $date = $this->store->findDate($id);
        if ($date instanceof FindDateFailure) {
            return match ($date) {
                FindDateFailure::NotFound => AddParticipantsFailure::UnknownDate,
                FindDateFailure::DatabaseFailed => AddParticipantsFailure::DatabaseFailed,
            };
        }
        if (null !== $date->cancelledAt) {
            return AddParticipantsFailure::Cancelled;
        }

        return match ([] === $memberIds ? null : $this->store->addParticipants($id, $memberIds)) {
            null => $date,
            StoreAddParticipantsFailure::UnknownDate => AddParticipantsFailure::UnknownDate,
            StoreAddParticipantsFailure::DatabaseFailed => AddParticipantsFailure::DatabaseFailed,
        };
    }

    /**
     * Removes the member from those who take part in the date, also from a
     * cancelled one. Who does not take part stays so.
     */
    #[\NoDiscard]
    public function removeParticipant(string $id, string $memberId): ChargierenDate|RemoveParticipantFailure
    {
        $date = $this->store->findDate($id);
        if ($date instanceof FindDateFailure) {
            return match ($date) {
                FindDateFailure::NotFound => RemoveParticipantFailure::UnknownDate,
                FindDateFailure::DatabaseFailed => RemoveParticipantFailure::DatabaseFailed,
            };
        }

        return $this->store->removeParticipant($id, $memberId) instanceof StoreRemoveParticipantFailure ? RemoveParticipantFailure::DatabaseFailed : $date;
    }

    /**
     * Removes the member from every date.
     */
    #[\NoDiscard]
    public function forget(string $memberId): ?ForgetFailure
    {
        return $this->store->forgetParticipant($memberId) instanceof ForgetParticipantFailure ? ForgetFailure::DatabaseFailed : null;
    }

    /**
     * The slug, or the first numbered form of it that no date has.
     */
    #[\NoDiscard]
    private function freeSlug(string $slug): SlugTakenFailure|string
    {
        $candidate = $slug;
        for ($number = 2; true; ++$number) {
            $taken = $this->store->slugTaken($candidate);
            if ($taken instanceof SlugTakenFailure || !$taken) {
                return $taken instanceof SlugTakenFailure ? $taken : $candidate;
            }
            $candidate = Slug::numbered($slug, $number);
        }
    }
}
