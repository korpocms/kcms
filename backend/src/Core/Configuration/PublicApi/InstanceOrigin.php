<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

/**
 * The form in which the instance's origins are stored in instance.php
 * and compared with the Origin header of a request (ADR 030).
 */
final class InstanceOrigin
{
    private function __construct() {}

    /**
     * Lower-cases scheme and host and drops the default port, so
     * "HTTPS://Example.org:443" and "https://example.org" are equal.
     * Returns null for anything that is no http(s) origin, such as "null"
     * or an address with a path or query.
     */
    public static function normalize(string $origin): ?string
    {
        if (1 !== preg_match('#^(https?)://([A-Za-z0-9.-]+|\[[0-9A-Fa-f:.]+\])(?::([0-9]{1,5}))?/?$#i', trim($origin), $match)) {
            return null;
        }
        $scheme = strtolower($match[1]);
        $port = $match[3] ?? '';
        $default = 'https' === $scheme ? '443' : '80';

        return $scheme.'://'.strtolower($match[2]).('' === $port || $port === $default ? '' : ':'.$port);
    }

    /**
     * Whether the host of a normalized origin is the local machine, which
     * a browser treats as secure without https.
     */
    public static function isLocal(string $origin): bool
    {
        $host = preg_replace('#^https?://|:[0-9]+$#', '', $origin);

        return in_array($host, ['localhost', '127.0.0.1', '[::1]'], true);
    }
}
