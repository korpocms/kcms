<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

use Kcms\Core\Configuration\PublicApi\InstanceOrigin;

/**
 * Rejects cross-site requests that could change state (ADR 030): every
 * request whose method is not GET, HEAD, or OPTIONS needs an Origin header
 * naming one of the instance's origins.
 *
 * The instance's origins come from the installation configuration. While
 * none are configured, for example during setup or in development, the
 * origin the request was sent to (scheme and Host header) is the only one
 * accepted. A cross-site request still fails then, because the browser
 * sends the foreign page's origin. Origins are compared in the form of
 * InstanceOrigin, so "HTTPS://Example.org:443" equals "https://example.org".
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
        $this->origins = array_values(array_filter(array_map(InstanceOrigin::normalize(...), $instanceOrigins)));
    }

    public function allows(Request $request): bool
    {
        if (in_array($request->method, self::SAFE_METHODS, true)) {
            return true;
        }
        $origin = InstanceOrigin::normalize($request->header('origin') ?? '');
        if (null === $origin) {
            return false;
        }
        $allowed = [] !== $this->origins ? $this->origins : [InstanceOrigin::normalize($request->ownOrigin() ?? '')];

        return in_array($origin, $allowed, true);
    }
}
