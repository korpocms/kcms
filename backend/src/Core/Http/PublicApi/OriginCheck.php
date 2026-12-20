<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * Rejects cross-site requests that could change state (ADR 030): every
 * request whose method is not GET, HEAD, or OPTIONS needs an Origin header
 * naming one of the instance's origins.
 *
 * The instance's origins come from the installation configuration. While
 * none are configured, for example during setup or in development, the
 * origin the request was sent to (scheme and Host header) is the only one
 * accepted. A cross-site request still fails then, because the browser
 * sends the foreign page's origin.
 */
final readonly class OriginCheck
{
    private const array SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

    /** @var list<string> */
    private array $origins;

    /**
     * @param list<string> $instanceOrigins such as "https://verein.example"
     */
    public function __construct(array $instanceOrigins)
    {
        $this->origins = array_values(array_filter(array_map(self::normalize(...), $instanceOrigins)));
    }

    public function allows(Request $request): bool
    {
        if (in_array($request->method, self::SAFE_METHODS, true)) {
            return true;
        }
        $origin = self::normalize($request->header('origin') ?? '');
        if (null === $origin) {
            return false;
        }
        $allowed = [] !== $this->origins ? $this->origins : [self::normalize($request->ownOrigin() ?? '')];

        return in_array($origin, $allowed, true);
    }

    /**
     * Lower-cases scheme and host and drops the default port, so
     * "HTTPS://Example.org:443" and "https://example.org" are equal.
     * Returns null for anything that is no http(s) origin, such as "null".
     */
    private static function normalize(string $origin): ?string
    {
        if (1 !== preg_match('#^(https?)://([A-Za-z0-9.-]+|\[[0-9A-Fa-f:.]+\])(?::([0-9]{1,5}))?/?$#i', trim($origin), $match)) {
            return null;
        }
        $scheme = strtolower($match[1]);
        $port = $match[3] ?? '';
        $default = 'https' === $scheme ? '443' : '80';

        return $scheme.'://'.strtolower($match[2]).('' === $port || $port === $default ? '' : ':'.$port);
    }
}
