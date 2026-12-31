<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Ports;

use Kcms\Features\Chargieren\Domain\Model\ChargierenDate;
use Kcms\Features\Chargieren\Domain\Model\DateSpan;
use Kcms\Features\Chargieren\Domain\Model\ListedDate;
use Kcms\Features\Chargieren\Domain\Model\Visit;

/**
 * The stored Chargiertermine and their participants.
 */
interface DateStore
{
    #[\NoDiscard]
    public function findDate(string $id): ChargierenDate|FindDateFailure;

    #[\NoDiscard]
    public function findDateBySlug(string $slug): ChargierenDate|FindDateBySlugFailure;

    /**
     * The IDs of the members who take part in the date.
     *
     * @return list<string>|ParticipantsFailure
     */
    #[\NoDiscard]
    public function participants(string $id): array|ParticipantsFailure;

    /**
     * The timed dates that start from $from to before $to, and the all-day
     * dates whose day, at midnight UTC, is from $firstDay to before
     * $endDay, in no particular order. Without a member, nobody is asking.
     *
     * @return list<ListedDate>|ListDatesFailure
     */
    #[\NoDiscard]
    public function listDates(\DateTimeImmutable $from, \DateTimeImmutable $to, \DateTimeImmutable $firstDay, \DateTimeImmutable $endDay, ?string $memberId): array|ListDatesFailure;

    #[\NoDiscard]
    public function span(): DateSpan|SpanFailure;

    #[\NoDiscard]
    public function slugTaken(string $slug): bool|SlugTakenFailure;

    #[\NoDiscard]
    public function addDate(ChargierenDate $date): ?AddDateFailure;

    /**
     * Replaces the fields of the date with the same ID; its slug and the
     * time it was created stay.
     */
    #[\NoDiscard]
    public function changeDate(ChargierenDate $date): ?ChangeDateFailure;

    /**
     * Deletes the date with its participants.
     */
    #[\NoDiscard]
    public function deleteDate(string $id): ?DeleteDateFailure;

    /**
     * Every date the organization hosts, cancelled ones too, newest first.
     *
     * @return list<Visit>|VisitsFailure
     */
    #[\NoDiscard]
    public function visits(string $hostId): array|VisitsFailure;

    /**
     * Every date the member takes part in, cancelled ones too, by start,
     * from the given start onward. An all-day date is stored as a day
     * without a zone, so its first start is given apart.
     *
     * @return list<ChargierenDate>|OwnDatesFailure
     */
    #[\NoDiscard]
    public function ownDates(string $memberId, \DateTimeImmutable $timedFrom, \DateTimeImmutable $allDayFrom): array|OwnDatesFailure;

    /**
     * Whether any date names the organization as its host.
     */
    #[\NoDiscard]
    public function isHost(string $organizationId): bool|IsHostFailure;

    /**
     * Adds the members to those who take part in the date, all or none.
     * Who takes part already stays, also when two requests add them at
     * once.
     *
     * @param non-empty-list<string> $memberIds
     */
    #[\NoDiscard]
    public function addParticipants(string $id, array $memberIds): ?AddParticipantsFailure;

    #[\NoDiscard]
    public function removeParticipant(string $id, string $memberId): ?RemoveParticipantFailure;

    /**
     * Removes the member from every date.
     */
    #[\NoDiscard]
    public function forgetParticipant(string $memberId): ?ForgetParticipantFailure;
}
