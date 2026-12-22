<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\CurrentSessionFailure;
use Kcms\Features\System\Domain\Extensions\CallerContact;
use Kcms\Features\System\Domain\Extensions\ContactAddress;
use Kcms\Features\System\Domain\Extensions\CurrentContactFailure;

/**
 * The signed-in caller's address from the Access feature, for the test
 * mail of the System feature. The current session needs no permission;
 * the System feature checks its own.
 */
final readonly class AccessCallerContact implements CallerContact
{
    public function __construct(private AccessFacade $access) {}

    #[\NoDiscard]
    public function current(): ContactAddress|CurrentContactFailure
    {
        $session = $this->access->currentSession();
        if ($session instanceof CurrentSessionFailure) {
            return match ($session) {
                CurrentSessionFailure::DatabaseFailed => CurrentContactFailure::Unavailable,
            };
        }
        $user = $session->user;

        return null === $user ? CurrentContactFailure::NoUser : new ContactAddress($user->email, $user->displayName);
    }
}
