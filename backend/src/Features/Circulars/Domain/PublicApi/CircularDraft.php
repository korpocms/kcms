<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\PublicApi;

/**
 * A circular as written. Exactly one of statusIds, listId, and
 * memberIds names its recipients: the statuses whose current members get
 * it, the Verteiler it goes to, or, to send the rest after a failed
 * batch, the members who did not get it.
 */
final readonly class CircularDraft
{
    /**
     * @param list<string>       $statusIds
     * @param ?string            $listId    null for another kind of recipients
     * @param list<string>       $memberIds
     * @param list<CircularFile> $files
     */
    public function __construct(
        public string $subject,
        public string $body,
        public array $statusIds,
        public ?string $listId,
        public array $memberIds,
        public array $files,
    ) {}
}
