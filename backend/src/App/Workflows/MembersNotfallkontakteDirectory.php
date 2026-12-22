<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\ProfileFailure;
use Kcms\Features\Members\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Notfallkontakte\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Notfallkontakte\Domain\Extensions\MemberDirectory;

/**
 * The members of the Members feature for the Notfallkontakte feature.
 */
final readonly class MembersNotfallkontakteDirectory implements MemberDirectory
{
    public function __construct(private MembersFacade $members) {}

    #[\NoDiscard]
    public function isVisible(string $memberRef): bool|IsVisibleFailure
    {
        // The profile frame decides who sees whom; it checks no permission of its own.
        $profile = $this->members->profile($memberRef);

        return match (true) {
            !$profile instanceof ProfileFailure => true,
            ProfileRefused::DatabaseFailed === $profile => IsVisibleFailure::Failed,
            default => false,
        };
    }
}
