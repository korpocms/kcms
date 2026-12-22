<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The group of a grant. A stale group no longer exists: it has no name
 * and no kind.
 */
final readonly class GrantedGroupView
{
    /**
     * @param string $kind     what the group is, such as "Funktion" or "Status"
     * @param bool   $archived whether the group can no longer be chosen; its grant stays in effect
     */
    public function __construct(
        public string $ref,
        public string $name,
        public string $kind,
        public bool $archived,
        public bool $stale,
    ) {}
}
