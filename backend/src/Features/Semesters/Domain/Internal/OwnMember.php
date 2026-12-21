<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\Security\PublicApi\Group;

/**
 * The group of one member that the feature owning members adds to the
 * principal of the member's account (ADR 036). Its reference is the only
 * thing this feature knows about that feature.
 */
final readonly class OwnMember implements Group
{
    public function __construct(private string $memberRef) {}

    public function groupReference(): string
    {
        return 'members.member:'.$this->memberRef;
    }
}
