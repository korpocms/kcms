<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * A group an account belongs to (ADR 036).
 */
final readonly class UserGroup
{
    /**
     * @param string $reference in the form <feature>.<kind>:<id>
     */
    public function __construct(
        public string $reference,
        public string $displayName,
        public string $kind,
    ) {}
}
