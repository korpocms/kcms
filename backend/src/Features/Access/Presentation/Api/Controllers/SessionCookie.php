<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Cookie;

/**
 * The session cookie of ADR 030: HttpOnly, Secure, SameSite=Lax, Path=/,
 * and bound to the exact host by the __Host- prefix. It has no Max-Age,
 * so it ends with the browser session; the server ends the session after
 * one day of inactivity or 30 days at most.
 *
 * Browsers accept Secure cookies on http://localhost, except Safari, so
 * the development setup needs Chrome or Firefox.
 */
final class SessionCookie
{
    public const string NAME = '__Host-kcms-session';

    public static function carrying(#[\SensitiveParameter] string $token): Cookie
    {
        return new Cookie(self::NAME, $token);
    }

    public static function cleared(): Cookie
    {
        return Cookie::expired(self::NAME);
    }
}
