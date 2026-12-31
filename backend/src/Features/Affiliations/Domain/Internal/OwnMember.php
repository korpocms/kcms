<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Internal;

use Kcms\Core\Security\PublicApi\Group;
use Kcms\Core\Security\PublicApi\Permission;
use Kcms\Core\Security\PublicApi\Principal;

/**
 * The group of one member that the feature owning members adds to the
 * principal of the member's account (ADR 036). Its reference is the only
 * thing this feature knows about that feature.
 */
final readonly class OwnMember implements Group
{
    public function __construct(private string $memberId) {}

    public function groupReference(): string
    {
        return 'members.member:'.$this->memberId;
    }

    /**
     * The permission a principal needs for the member's data: the own one
     * if the member is its own, otherwise the one for every member.
     */
    public static function required(Principal $principal, string $memberId, Permission $own, Permission $any): Permission
    {
        return $principal->belongsTo(new self($memberId)) ? $own : $any;
    }
}
