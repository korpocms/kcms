<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\PublicApi;

/**
 * A circular as written. Exactly one of the lists names its recipients:
 * the statuses whose current members get it, or, to send the rest after
 * a failed batch, the members who did not get it.
 */
final readonly class CircularDraft
{
    /**
     * @param list<string>       $statusIds
     * @param list<string>       $memberIds
     * @param list<CircularFile> $files
     */
    public function __construct(
        public string $subject,
        public string $body,
        public array $statusIds,
        public array $memberIds,
        public array $files,
    ) {}
}
