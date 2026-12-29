<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Features\Access\Domain\PublicApi\CurrentSession;
use Kcms\Features\Access\Presentation\Api\Models\Session;
use Kcms\Features\Access\Presentation\Api\Models\SessionUser;

/**
 * Maps the facade's session to the API model.
 */
final class SessionModel
{
    public static function of(CurrentSession $session): Session
    {
        return new Session(
            null === $session->user ? null : new SessionUser($session->user->displayName, $session->user->email),
            $session->permissionNames,
            InstanceTimeZone::NAME,
            $session->parallelRequests,
        );
    }
}
