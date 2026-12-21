<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

/**
 * Permission names that no group can be granted: unknown, always granted,
 * or reserved for administrators.
 */
final readonly class UngrantablePermissions implements ReplaceGroupPermissionsFailure
{
    /**
     * @param non-empty-list<string> $names
     */
    public function __construct(public array $names) {}
}
