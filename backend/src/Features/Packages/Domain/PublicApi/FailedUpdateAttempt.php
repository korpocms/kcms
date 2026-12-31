<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * The last failed attempt of an update.
 */
final readonly class FailedUpdateAttempt
{
    /**
     * @param string                  $detail  the technical text, in English
     * @param null|\DateTimeImmutable $retryAt when KCMS tries again by itself, or null if it does not
     */
    public function __construct(
        public FailedUpdateStep $step,
        public string $detail,
        public \DateTimeImmutable $at,
        public ?\DateTimeImmutable $retryAt,
    ) {}
}
