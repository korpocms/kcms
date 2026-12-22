<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

/**
 * The address of the page that sets a password with a link (ADR 030).
 */
interface LinkAddress
{
    /**
     * The address that carries the token in its fragment, so browsers
     * never send the token to a server, also not as a referrer.
     */
    #[\NoDiscard]
    public function url(#[\SensitiveParameter] string $token): LinkUrlFailure|string;
}
