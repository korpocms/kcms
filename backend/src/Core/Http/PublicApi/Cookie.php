<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * A cookie to set. Cookies default to Secure, HttpOnly, SameSite=Lax, and
 * Path=/, the settings of the session cookie (ADR 030). A name with the
 * __Host- prefix is accepted only with Secure, Path=/, and no Domain, as
 * browsers require; such a cookie is bound to the exact host.
 *
 * KCMS builds every cookie from its own constants and tokens, so a cookie
 * that breaks these rules is a bug (ADR 037).
 */
final readonly class Cookie
{
    private const string NAME = '/^[!#$%&\'*+\-.^_`|~0-9A-Za-z]+$/';

    private const string VALUE = '/^[\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]*$/';

    /**
     * @param null|int $maxAge seconds until the cookie expires; null for a cookie that ends with the browser session
     */
    public function __construct(
        public string $name,
        #[\SensitiveParameter]
        public string $value,
        public ?int $maxAge = null,
        public string $path = '/',
        public ?string $domain = null,
        public bool $secure = true,
        public bool $httpOnly = true,
        public SameSite $sameSite = SameSite::Lax,
    ) {
        if (1 !== preg_match(self::NAME, $name)) {
            throw new Unrecoverable(sprintf('Cookie names are tokens, but "%s" is not.', $name));
        }
        if (1 !== preg_match(self::VALUE, $value)) {
            throw new Unrecoverable(sprintf('Cookie values are encoded, but the value of "%s" is not.', $name));
        }
        if (1 !== preg_match('#^/[^;\s]*$#', $path) || (null !== $domain && 1 !== preg_match('/^[A-Za-z0-9.-]+$/', $domain))) {
            throw new Unrecoverable(sprintf('Cookie paths and domains are valid, but those of "%s" are not.', $name));
        }
        if (str_starts_with($name, '__Host-') && (!$secure || '/' !== $path || null !== $domain)) {
            throw new Unrecoverable('a __Host- cookie has Secure, Path=/, and no Domain');
        }
        if (str_starts_with($name, '__Secure-') && !$secure) {
            throw new Unrecoverable('a __Secure- cookie has Secure');
        }
        if (SameSite::None === $sameSite && !$secure) {
            throw new Unrecoverable('a cookie with SameSite=None has Secure');
        }
    }

    /**
     * A cookie that makes the browser delete the cookie of that name. Pass
     * the same path and domain the cookie was set with.
     */
    public static function expired(string $name, string $path = '/', ?string $domain = null): self
    {
        return new self($name, '', 0, $path, $domain);
    }

    /**
     * The value of the Set-Cookie header.
     */
    public function headerValue(): string
    {
        $attributes = [$this->name.'='.$this->value];
        if (null !== $this->maxAge) {
            $attributes[] = 'Max-Age='.max(0, $this->maxAge);
        }
        $attributes[] = 'Path='.$this->path;
        if (null !== $this->domain) {
            $attributes[] = 'Domain='.$this->domain;
        }
        if ($this->secure) {
            $attributes[] = 'Secure';
        }
        if ($this->httpOnly) {
            $attributes[] = 'HttpOnly';
        }
        $attributes[] = 'SameSite='.$this->sameSite->value;

        return implode('; ', $attributes);
    }
}
