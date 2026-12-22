<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\CurrentSessionFailure;
use Kcms\Features\Circulars\Domain\Extensions\CircularAuthor;
use Kcms\Features\Circulars\Domain\Extensions\CircularSender;
use Kcms\Features\Circulars\Domain\Extensions\SenderFailure;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Members\Domain\PublicApi\ProfileRefused;

/**
 * The writer of a circular: the caller's own member from the Members
 * feature and the caller's account from Access (PRD 009). Both are the
 * caller's own data, which needs no permission.
 */
final readonly class MembersCircularSender implements CircularSender
{
    public function __construct(
        private MembersFacade $members,
        private AccessFacade $access,
    ) {}

    #[\NoDiscard]
    public function sender(): CircularAuthor|SenderFailure
    {
        $session = $this->access->currentSession();
        if ($session instanceof CurrentSessionFailure) {
            return match ($session) {
                CurrentSessionFailure::DatabaseFailed => SenderFailure::Failed,
            };
        }
        $user = $session->user;
        if (null === $user) {
            return SenderFailure::NoUser;
        }
        $profile = $this->members->profile(null);

        return match (true) {
            $profile instanceof ProfileDenied => SenderFailure::Failed,
            ProfileRefused::NoOwnMember === $profile => new CircularAuthor($user->displayName, null, $user->email),
            $profile instanceof ProfileRefused => SenderFailure::Failed,
            default => new CircularAuthor($profile->name, $profile->email, $user->email),
        };
    }
}
