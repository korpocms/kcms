<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Ports;

use Kcms\Features\Registration\Domain\Model\RegistrationRequest;

interface RequestRepository
{
    public function add(RegistrationRequest $request): void;

    /**
     * The request if it is still pending.
     */
    public function pendingById(string $id): ?RegistrationRequest;

    /**
     * @return list<RegistrationRequest> the pending requests, oldest first
     */
    public function pending(): array;

    /**
     * @return list<RegistrationRequest> the archived requests, most recently archived first
     */
    public function archived(): array;

    public function markAccepted(string $id, \DateTimeImmutable $acceptedAt): void;

    public function markArchived(string $id, \DateTimeImmutable $archivedAt): void;

    /**
     * The request if it is archived.
     */
    public function archivedById(string $id): ?RegistrationRequest;

    /**
     * Opens the archived request again.
     */
    public function markRestored(string $id): void;
}
