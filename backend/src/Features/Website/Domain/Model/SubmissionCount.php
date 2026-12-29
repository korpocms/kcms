<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * The messages that count towards the rate limit now, including the one
 * just added.
 */
final readonly class SubmissionCount
{
    /**
     * @param int                $id                of the message just added
     * @param \DateTimeImmutable $clientOldestEnds  when the oldest message of the client stops counting
     * @param \DateTimeImmutable $overallOldestEnds when the oldest message of all stops counting
     */
    public function __construct(
        public int $id,
        public int $ofClient,
        public int $overall,
        public \DateTimeImmutable $clientOldestEnds,
        public \DateTimeImmutable $overallOldestEnds,
    ) {}
}
