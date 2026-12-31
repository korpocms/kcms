<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Internal;

use Kcms\Core\Security\PublicApi\Principal;

/**
 * The member linked to the principal's account. The feature owning members
 * adds a group of that member to the principal (ADR 036); its reference is
 * the only thing this feature knows about that feature.
 */
final class OwnMember
{
    private const string PREFIX = 'members.member:';

    private function __construct() {}

    /**
     * The principal's own member, or null without one.
     */
    public static function of(Principal $principal): ?string
    {
        foreach ($principal->groupReferences as $reference) {
            if (str_starts_with($reference, self::PREFIX)) {
                return substr($reference, strlen(self::PREFIX));
            }
        }

        return null;
    }
}
