<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\Extensions\HasMemberFailure;
use Kcms\Features\Access\Domain\Extensions\MemberLink;
use Kcms\Features\Members\Domain\PublicApi\AccountMemberFailure;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;

/**
 * The member links of the Members feature for the Access feature.
 */
final readonly class MembersMemberLink implements MemberLink
{
    public function __construct(private MembersFacade $members) {}

    #[\NoDiscard]
    public function hasMember(string $userId): bool|HasMemberFailure
    {
        $member = $this->members->accountMember($userId);

        return match ($member) {
            AccountMemberFailure::NotLinked => false,
            AccountMemberFailure::DatabaseFailed => HasMemberFailure::Unavailable,
            default => true,
        };
    }
}
