<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Extensions;

/**
 * A group a user belongs to, with the name and the kind the user
 * administration shows.
 */
final readonly class NamedGroup
{
    /**
     * @param string $reference in the form <feature>.<kind>:<id> (ADR 036)
     */
    public function __construct(
        public string $reference,
        public string $displayName,
        /** What the group stands for, such as "Status", in the user's language. */
        public string $kind,
    ) {}
}
