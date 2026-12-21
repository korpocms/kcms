<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\App\Presentation\AuthenticateFailure;
use Kcms\App\Presentation\RequestAuthenticator;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Logging\PublicApi\Log;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\ResolvePrincipalFailure;
use Kcms\Features\Access\Presentation\Api\AccessApiEntry;

/**
 * Resolves the request's principal from the session cookie through the
 * Access facade and hands it to Security (ADR 027, ADR 030). Log entries
 * written afterwards carry the user as actor. While no database is
 * configured, the principal is anonymous without permissions.
 */
final readonly class SessionAuthenticator implements RequestAuthenticator
{
    public function __construct(
        private ?AccessFacade $access,
        private Security $security,
        private Log $log,
    ) {}

    #[\NoDiscard]
    public function authenticate(Request $request): ?AuthenticateFailure
    {
        $principal = $this->access?->resolvePrincipal($request->cookie(AccessApiEntry::SESSION_COOKIE)) ?? Principal::anonymous();
        if ($principal instanceof ResolvePrincipalFailure) {
            return match ($principal) {
                ResolvePrincipalFailure::CorruptUserId => AuthenticateFailure::CorruptUserId,
                ResolvePrincipalFailure::DatabaseFailed => AuthenticateFailure::DatabaseFailed,
            };
        }
        $this->security->authenticate($principal);
        $this->log->setActor($principal->user?->value);

        return null;
    }
}
