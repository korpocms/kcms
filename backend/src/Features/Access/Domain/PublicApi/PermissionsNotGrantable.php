<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * Permission names that are not in the catalog of grantable permissions.
 */
final readonly class PermissionsNotGrantable implements SetGroupPermissionsFailure
{
    /**
     * @param non-empty-list<string> $names in the order they were given
     */
    public function __construct(public array $names) {}
}
