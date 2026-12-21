<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Registration\Fakes;

use Kcms\Features\Registration\Domain\Model\RegistrationRequest;
use Kcms\Features\Registration\Domain\Ports\RequestRepository;

final class InMemoryRequests implements RequestRepository
{
    /** @var array<string, RegistrationRequest> */
    public array $pending = [];

    /** @var array<string, string> the decision by request ID */
    public array $decided = [];

    /** @var list<RegistrationRequest> most recently archived first */
    private array $archived = [];

    public function add(RegistrationRequest $request): void
    {
        $this->pending[$request->id] = $request;
    }

    public function pendingById(string $id): ?RegistrationRequest
    {
        return $this->pending[$id] ?? null;
    }

    public function pending(): array
    {
        return array_values($this->pending);
    }

    public function archived(): array
    {
        return $this->archived;
    }

    public function markAccepted(string $id, \DateTimeImmutable $acceptedAt): void
    {
        unset($this->pending[$id]);
        $this->decided[$id] = 'accepted';
    }

    public function markArchived(string $id, \DateTimeImmutable $archivedAt): void
    {
        $request = $this->pending[$id];
        unset($this->pending[$id]);
        $this->decided[$id] = 'archived';
        array_unshift($this->archived, new RegistrationRequest($request->id, $request->email, $request->firstName, $request->lastName, $request->birthday, $request->createdAt, $archivedAt));
    }
}
