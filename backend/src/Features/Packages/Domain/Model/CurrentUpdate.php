<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * The update of the core that administrators see.
 */
final readonly class CurrentUpdate
{
    /**
     * @param null|string        $requiredPhp the PHP constraint, only for an unsuitable update
     * @param null|FailedAttempt $failure     only for a failed update
     */
    public function __construct(
        public PackageUpdate $update,
        public CurrentUpdateState $state,
        public ?string $requiredPhp = null,
        public ?FailedAttempt $failure = null,
    ) {}
}
