<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Ports\UpdateStore;

final class InMemoryUpdates implements UpdateStore
{
    /** @var array<string, PackageUpdate> */
    public array $updates = [];

    /** @var list<string> the step of every save, as "status/step" */
    public array $history = [];

    public function ofPackage(string $packageId): array
    {
        return array_values(array_filter($this->updates, static fn (PackageUpdate $update): bool => $update->packageId() === $packageId));
    }

    public function open(): array
    {
        return array_values(array_filter($this->updates, static fn (PackageUpdate $update): bool => $update->status->isOpen()));
    }

    public function find(string $id): ?PackageUpdate
    {
        return $this->updates[$id] ?? null;
    }

    public function save(PackageUpdate $update, \DateTimeImmutable $now): void
    {
        $this->updates[$update->id] = $update;
        $this->history[] = $update->status->value.'/'.$update->step->value;
    }

    public function claim(string $id, UpdateStatus $expected, UpdateStatus $next, \DateTimeImmutable $now): bool
    {
        $update = $this->updates[$id] ?? null;
        if (null === $update || $update->status !== $expected) {
            return false;
        }
        $this->updates[$id] = new PackageUpdate($update->id, $update->entry, $update->fromVersion, $update->sourceId, $next, $update->step, $update->attempts, $update->lastError, $update->progress, $now, $update->retryAt, $update->createdAt);

        return true;
    }
}
