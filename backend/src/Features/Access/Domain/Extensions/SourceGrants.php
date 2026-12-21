<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Extensions;

/**
 * What a permission source grants one user.
 */
final readonly class SourceGrants
{
    /**
     * @param list<string>     $permissionNames
     * @param list<NamedGroup> $groups
     */
    public function __construct(
        public array $permissionNames = [],
        public array $groups = [],
    ) {}
}
