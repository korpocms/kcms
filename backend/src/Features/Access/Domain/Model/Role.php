<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * A role bundles permission names. Stored names may be stale, for example
 * of a removed permission; they grant nothing (ADR 027).
 */
final readonly class Role
{
    /**
     * @param list<string> $permissionNames
     */
    public function __construct(
        public string $id,
        public string $name,
        public ?BuiltinRole $builtin,
        public array $permissionNames,
    ) {}
}
