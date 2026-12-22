<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Ports\GroupPermissionRepository;
use Kcms\Features\Access\Domain\Ports\GroupPermissionsOfFailure;
use Kcms\Features\Access\Domain\Ports\ReplaceGroupPermissionsFailure as ReplaceStoredGroupPermissionsFailure;

/**
 * The permissions that groups grant their members (ADR 027, ADR 036).
 * Only grantable permissions are stored and counted, so a group never
 * grants a permission reserved for administrators, and names that are no
 * longer registered grant nothing.
 */
final readonly class GroupPermissionService
{
    private const string GROUP_REFERENCE = '/^[a-z][A-Za-z0-9]*\.[a-z][A-Za-z0-9]*:[A-Za-z0-9-]{1,64}$/D';

    /**
     * @param list<string> $grantableNames the names of the permissions groups can be granted
     */
    public function __construct(
        private GroupPermissionRepository $grants,
        private array $grantableNames,
    ) {}

    /**
     * @param list<string> $groupReferences
     *
     * @return GrantedToFailure|list<string> the grantable permission names that any of the groups grants, ordered by name
     */
    #[\NoDiscard]
    public function grantedTo(array $groupReferences): array|GrantedToFailure
    {
        $stored = $this->grants->permissionsOf($groupReferences);
        if ($stored instanceof GroupPermissionsOfFailure) {
            return GrantedToFailure::DatabaseFailed;
        }
        $names = array_values(array_intersect($this->grantableNames, $stored));
        sort($names);

        return $names;
    }

    /**
     * @param list<string> $permissionNames
     */
    #[\NoDiscard]
    public function replace(string $groupReference, array $permissionNames): ?ReplaceGroupPermissionsFailure
    {
        if (1 !== preg_match(self::GROUP_REFERENCE, $groupReference)) {
            return ReplaceGroupPermissionsRefused::MalformedGroupReference;
        }
        $unknown = array_values(array_diff($permissionNames, $this->grantableNames));
        if ([] !== $unknown) {
            return new UngrantablePermissions($unknown);
        }

        return $this->grants->replace($groupReference, array_values(array_unique($permissionNames))) instanceof ReplaceStoredGroupPermissionsFailure
            ? ReplaceGroupPermissionsRefused::DatabaseFailed
            : null;
    }
}
