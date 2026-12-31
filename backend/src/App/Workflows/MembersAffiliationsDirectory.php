<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Affiliations\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Affiliations\Domain\Extensions\MemberDirectory;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\ProfileFailure;
use Kcms\Features\Members\Domain\PublicApi\ProfileRefused;

/**
 * The members of the Members feature for the Affiliations feature.
 * Whether one member is visible follows the caller's access to the
 * member's profile; nothing is lent for it.
 */
final readonly class MembersAffiliationsDirectory implements MemberDirectory
{
    public function __construct(private MembersFacade $members) {}

    #[\NoDiscard]
    public function isVisible(string $memberId): bool|IsVisibleFailure
    {
        // The profile frame decides who sees whom; it checks no permission of its own.
        $profile = $this->members->profile($memberId);

        return match (true) {
            !$profile instanceof ProfileFailure => true,
            ProfileRefused::DatabaseFailed === $profile => IsVisibleFailure::Failed,
            default => false,
        };
    }
}
