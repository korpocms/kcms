<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * The last failed attempt of an update (ADR 018).
 */
final readonly class FailedAttempt
{
    /**
     * @param string                  $detail  the technical text the update recorded
     * @param null|\DateTimeImmutable $retryAt when the update run tries again by itself, or null if it does not
     */
    public function __construct(
        public UpdateStep $step,
        public string $detail,
        public \DateTimeImmutable $at,
        public ?\DateTimeImmutable $retryAt,
    ) {}
}
