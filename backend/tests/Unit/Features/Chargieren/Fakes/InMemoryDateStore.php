<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Chargieren\Fakes;

use Kcms\Features\Chargieren\Domain\Model\ChargierenDate;
use Kcms\Features\Chargieren\Domain\Ports\AddDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\ChangeDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\DateStore;
use Kcms\Features\Chargieren\Domain\Ports\DeleteDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\FindDateBySlugFailure;
use Kcms\Features\Chargieren\Domain\Ports\FindDateFailure;

final class InMemoryDateStore implements DateStore
{
    /** @var array<string, ChargierenDate> */
    public array $dates = [];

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
        return [];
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
        unset($this->dates[$id]);

        return null;
    }
}
