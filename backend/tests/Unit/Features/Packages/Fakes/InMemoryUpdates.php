<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Ports\ClaimUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\FindUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\OpenUpdatesFailure;
use Kcms\Features\Packages\Domain\Ports\RequestUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\SaveUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\SupersedeUpdateFailure;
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

    /** @var null|\Closure(): mixed what another request does right before the next conditional change */
    public ?\Closure $meanwhile = null;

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

    #[\NoDiscard]
    public function request(string $id, \DateTimeImmutable $now): bool|RequestUpdateFailure
    {
        return $this->unavailable ? RequestUpdateFailure::DatabaseFailed : $this->change($id, [UpdateStatus::Pending, UpdateStatus::Abandoned], UpdateStatus::Requested);
    }

    #[\NoDiscard]
    public function supersede(string $id, \DateTimeImmutable $now): bool|SupersedeUpdateFailure
    {
        return $this->unavailable ? SupersedeUpdateFailure::DatabaseFailed : $this->change($id, [UpdateStatus::Pending], UpdateStatus::Superseded);
    }

    /**
     * The saved update, which the test expects to exist.
     */
    public function get(string $id): PackageUpdate
    {
        return $this->updates[$id] ?? throw new \LogicException(sprintf('No update %s was saved.', $id));
    }

    /**
     * @param list<UpdateStatus> $expected
     */
    private function change(string $id, array $expected, UpdateStatus $next): bool
    {
        $meanwhile = $this->meanwhile;
        $this->meanwhile = null;
        if (null !== $meanwhile) {
            $meanwhile();
        }
        $update = $this->updates[$id] ?? null;
        if (null === $update || !in_array($update->status, $expected, true)) {
            return false;
        }
        $this->updates[$id] = $update->withStatus($next);

        return true;
    }
}
