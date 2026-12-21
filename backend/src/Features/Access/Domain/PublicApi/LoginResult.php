<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * A new session: its token, which only the session cookie may carry, and
 * the logged-in user's session.
 */
final readonly class LoginResult
{
    public function __construct(
        #[\SensitiveParameter]
        public string $sessionToken,
        public CurrentSession $session,
    ) {}
}
