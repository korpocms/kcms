<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * A group the grant editor offers.
 */
final readonly class GroupOptionView
{
    /**
     * @param string $kind what the group is, such as "Funktion" or "Status"
     */
    public function __construct(
        public string $ref,
        public string $name,
        public string $kind,
    ) {}
}
