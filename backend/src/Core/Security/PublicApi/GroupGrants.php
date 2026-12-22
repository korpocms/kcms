<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

/**
 * The grants a feature stores for groups on its objects (ADR 036). Every
 * feature that grants groups access implements it in its PublicApi, and
 * app collects the implementations.
 */
interface GroupGrants
{
    /**
     * What the feature grants the group.
     *
     * @return GrantsOfFailure|list<GrantedObject>
     */
    #[\NoDiscard]
    public function grantsOf(string $groupRef): array|GrantsOfFailure;

    /**
     * Removes every grant to the group, when the group is deleted.
     */
    #[\NoDiscard]
    public function revokeAll(string $groupRef): ?RevokeAllFailure;
}
