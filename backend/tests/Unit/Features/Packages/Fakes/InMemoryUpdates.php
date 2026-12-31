<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Ports\ClaimUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\FindUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\OpenUpdatesFailure;
use Kcms\Features\Packages\Domain\Ports\SaveUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\UpdatesOfPackageFailure;
use Kcms\Features\Packages\Domain\Ports\UpdateStore;

final class InMemoryUpdates implements UpdateStore
{
    /** @var array<string, PackageUpdate> */
    public array $updates = [];

    /** @var list<string> the step of every save, as "status/step" */
    public array $history = [];

    /** Whether every call fails as if the database were gone. */
    public bool $unavailable = false;

    /** A status whose save fails as if the database were gone. */
    public ?UpdateStatus $refusedStatus = null;

    #[\NoDiscard]
    public function ofPackage(string $packageId): array|UpdatesOfPackageFailure
    {
        if ($this->unavailable) {
            return UpdatesOfPackageFailure::DatabaseFailed;
        }

        return array_values(array_filter($this->updates, static fn (PackageUpdate $update): bool => $update->packageId() === $packageId));
    }

    #[\NoDiscard]
    public function open(): array|OpenUpdatesFailure
    {
        if ($this->unavailable) {
            return OpenUpdatesFailure::DatabaseFailed;
        }

        return array_values(array_filter($this->updates, static fn (PackageUpdate $update): bool => $update->status->isOpen()));
    }

    #[\NoDiscard]
    public function find(string $id): FindUpdateFailure|PackageUpdate
    {
        if ($this->unavailable) {
            return FindUpdateFailure::DatabaseFailed;
        }

        return $this->updates[$id] ?? FindUpdateFailure::NotFound;
    }

    #[\NoDiscard]
    public function save(PackageUpdate $update, \DateTimeImmutable $now): ?SaveUpdateFailure
    {
        if ($this->unavailable || $update->status === $this->refusedStatus) {
            return SaveUpdateFailure::DatabaseFailed;
        }
        $this->updates[$update->id] = $update;
        $this->history[] = $update->status->value.'/'.$update->step->value;

        return null;
    }

    #[\NoDiscard]
    public function claim(string $id, UpdateStatus $expected, UpdateStatus $next, \DateTimeImmutable $now): bool|ClaimUpdateFailure
    {
        if ($this->unavailable) {
            return ClaimUpdateFailure::DatabaseFailed;
        }
        $update = $this->updates[$id] ?? null;
        if (null === $update || $update->status !== $expected) {
            return false;
        }
        $this->updates[$id] = new PackageUpdate($update->id, $update->entry, $update->fromVersion, $update->sourceId, $next, $update->step, $update->attempts, $update->lastError, $update->progress, $now, $update->retryAt, $update->createdAt, $now);

        return true;
    }

    /**
     * The saved update, which the test expects to exist.
     */
    public function get(string $id): PackageUpdate
    {
        return $this->updates[$id] ?? throw new \LogicException(sprintf('No update %s was saved.', $id));
    }
}
