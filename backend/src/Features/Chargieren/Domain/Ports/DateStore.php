<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Ports;

use Kcms\Features\Chargieren\Domain\Model\ChargierenDate;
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
     * Whether any date names the organization as its host.
     */
    #[\NoDiscard]
    public function isHost(string $organizationId): bool|IsHostFailure;
}
