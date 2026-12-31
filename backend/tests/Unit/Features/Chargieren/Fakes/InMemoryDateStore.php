<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Chargieren\Fakes;

use Kcms\Features\Chargieren\Domain\Model\ChargierenDate;
use Kcms\Features\Chargieren\Domain\Model\DateSpan;
use Kcms\Features\Chargieren\Domain\Model\ListedDate;
use Kcms\Features\Chargieren\Domain\Model\Visit;
use Kcms\Features\Chargieren\Domain\Ports\AddDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\AddParticipantsFailure;
use Kcms\Features\Chargieren\Domain\Ports\ChangeDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\DateStore;
use Kcms\Features\Chargieren\Domain\Ports\DeleteDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\FindDateBySlugFailure;
use Kcms\Features\Chargieren\Domain\Ports\FindDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\ForgetParticipantFailure;
use Kcms\Features\Chargieren\Domain\Ports\RemoveParticipantFailure;

final class InMemoryDateStore implements DateStore
{
    /** @var array<string, ChargierenDate> */
    public array $dates = [];

    /** @var array<string, list<string>> the members by date */
    public array $participants = [];

    /** What adding participants fails with, null if it works. */
    public ?AddParticipantsFailure $addFailure = null;

    public function findDate(string $id): ChargierenDate|FindDateFailure
    {
        return $this->dates[$id] ?? FindDateFailure::NotFound;
    }

    public function findDateBySlug(string $slug): ChargierenDate|FindDateBySlugFailure
    {
        return array_find($this->dates, static fn (ChargierenDate $date): bool => $date->slug === $slug) ?? FindDateBySlugFailure::NotFound;
    }

    public function participants(string $id): array
    {
        return $this->participants[$id] ?? [];
    }

    public function listDates(\DateTimeImmutable $from, \DateTimeImmutable $to, \DateTimeImmutable $firstDay, \DateTimeImmutable $endDay, ?string $memberId): array
    {
        $dates = array_filter($this->dates, static fn (ChargierenDate $date): bool => $date->isAllDay
            ? $date->startsAt >= $firstDay && $date->startsAt < $endDay
            : $date->startsAt >= $from && $date->startsAt < $to);

        return array_values(array_map(static fn (ChargierenDate $date): ListedDate => new ListedDate($date, 0, false), $dates));
    }

    public function span(): DateSpan
    {
        $starts = fn (bool $isAllDay): array => array_values(array_map(
            static fn (ChargierenDate $date): \DateTimeImmutable => $date->startsAt,
            array_filter($this->dates, static fn (ChargierenDate $date): bool => $date->isAllDay === $isAllDay),
        ));
        $timed = $starts(false);
        $allDay = $starts(true);

        return new DateSpan([] === $timed ? null : min($timed), [] === $timed ? null : max($timed), [] === $allDay ? null : min($allDay), [] === $allDay ? null : max($allDay));
    }

    public function slugTaken(string $slug): bool
    {
        return $this->findDateBySlug($slug) instanceof ChargierenDate;
    }

    public function addDate(ChargierenDate $date): ?AddDateFailure
    {
        $this->dates[$date->id] = $date;

        return null;
    }

    public function changeDate(ChargierenDate $date): ?ChangeDateFailure
    {
        $this->dates[$date->id] = $date;

        return null;
    }

    public function deleteDate(string $id): ?DeleteDateFailure
    {
        unset($this->dates[$id], $this->participants[$id]);

        return null;
    }

    public function addParticipants(string $id, array $memberIds): ?AddParticipantsFailure
    {
        if (null === $this->addFailure) {
            $this->participants[$id] = array_values(array_unique([...$this->participants[$id] ?? [], ...$memberIds]));
        }

        return $this->addFailure;
    }

    public function removeParticipant(string $id, string $memberId): ?RemoveParticipantFailure
    {
        $this->participants[$id] = array_values(array_diff($this->participants[$id] ?? [], [$memberId]));

        return null;
    }

    public function forgetParticipant(string $memberId): ?ForgetParticipantFailure
    {
        $this->participants = array_map(static fn (array $members): array => array_values(array_diff($members, [$memberId])), $this->participants);

        return null;
    }

    public function visits(string $hostId): array
    {
        $dates = array_values(array_filter($this->dates, static fn (ChargierenDate $date): bool => $date->hostId === $hostId));
        usort($dates, static fn (ChargierenDate $one, ChargierenDate $other): int => $other->startsAt <=> $one->startsAt);

        return array_map(static fn (ChargierenDate $date): Visit => new Visit($date, 0), $dates);
    }

    public function ownDates(string $memberId, \DateTimeImmutable $timedFrom, \DateTimeImmutable $allDayFrom): array
    {
        $dates = array_filter($this->dates, fn (ChargierenDate $date): bool => in_array($memberId, $this->participants[$date->id] ?? [], true) && $date->startsAt >= ($date->isAllDay ? $allDayFrom : $timedFrom));
        usort($dates, static fn (ChargierenDate $one, ChargierenDate $other): int => $one->startsAt <=> $other->startsAt);

        return $dates;
    }

    public function isHost(string $organizationId): bool
    {
        return array_any($this->dates, static fn (ChargierenDate $date): bool => $date->hostId === $organizationId);
    }
}
