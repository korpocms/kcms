<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

/**
 * A group as GroupDirectory lists it for pickers and grant lists
 * (ADR 036).
 */
final readonly class DirectoryGroup
{
    /**
     * @param string $ref      the stable reference, <feature>.<kind>:<id>
     * @param string $name     the display name, such as "Fuchsmajor"
     * @param string $kind     what the group is, in the user's language, such as "Funktion" or "Status"
     * @param bool   $archived whether the group can no longer be chosen; its grants stay in effect
     */
    public function __construct(
        public string $ref,
        public string $name,
        public string $kind,
        public bool $archived,
    ) {}
}
