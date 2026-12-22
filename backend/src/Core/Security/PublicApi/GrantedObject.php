<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

/**
 * One object that a feature grants a group access to (ADR 036), for
 * showing, for example on the page of an office, what the group may use.
 * It names the object only as far as a list needs; the owning feature
 * shows the rest.
 */
final readonly class GrantedObject
{
    /**
     * @param string $owner    the feature that owns the object and stores the grant, such as "files"
     * @param string $objectId the object's ID within that feature, for a link to it
     * @param string $label    the object's display name, such as a folder's path
     * @param string $level    the owning feature's access level, such as "read" or "write"
     */
    public function __construct(
        public string $owner,
        public string $objectId,
        public string $label,
        public string $level,
    ) {}
}
