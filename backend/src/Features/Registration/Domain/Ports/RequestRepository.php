<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Ports;

use Kcms\Features\Registration\Domain\Model\RegistrationRequest;

interface RequestRepository
{
    #[\NoDiscard]
    public function add(RegistrationRequest $request): ?AddRequestFailure;

    /**
     * The request if it is still pending.
     */
    #[\NoDiscard]
    public function pendingById(string $id): FindPendingRequestFailure|RegistrationRequest;

    /**
     * @return list<RegistrationRequest>|PendingRequestsFailure the pending requests, oldest first
     */
    #[\NoDiscard]
    public function pending(): array|PendingRequestsFailure;

    /**
     * @return ArchivedRequestsFailure|list<RegistrationRequest> the archived requests, most recently archived first
     */
    #[\NoDiscard]
    public function archived(): ArchivedRequestsFailure|array;

    #[\NoDiscard]
    public function markAccepted(string $id, \DateTimeImmutable $acceptedAt): ?MarkAcceptedFailure;

    #[\NoDiscard]
    public function markArchived(string $id, \DateTimeImmutable $archivedAt): ?MarkArchivedFailure;

    /**
     * The request if it is archived.
     */
    #[\NoDiscard]
    public function archivedById(string $id): FindArchivedRequestFailure|RegistrationRequest;

    /**
     * Opens the archived request again.
     */
    #[\NoDiscard]
    public function markRestored(string $id): ?MarkRestoredFailure;
}
