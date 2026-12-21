<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Cookie;

/**
 * The claim cookie of the setup (ADR 025). It has the settings of the
 * session cookie (ADR 030): HttpOnly, Secure, SameSite=Lax, Path=/, bound
 * to the exact host, and no Max-Age.
 */
final class ClaimCookie
{
    public const string NAME = '__Host-kcms-setup';

    public static function carrying(#[\SensitiveParameter] string $token): Cookie
    {
        return new Cookie(self::NAME, $token);
    }

    public static function cleared(): Cookie
    {
        return Cookie::expired(self::NAME);
    }
}
