<?php

declare(strict_types=1);

namespace Kcms\Core\Network\Internal;

/**
 * An absolute http or https URL without credentials, split into the parts
 * the guard checks.
 */
final readonly class TargetUrl
{
    /**
     * @param non-empty-string $url
     * @param non-empty-string $host
     */
    private function __construct(
        public string $url,
        public string $scheme,
        public string $host,
        public int $port,
    ) {}

    /**
     * @throws RequestFailed if the URL is not an absolute http or https URL
     */
    public static function parse(string $url): self
    {
        $parts = parse_url($url);
        $scheme = strtolower($parts['scheme'] ?? '');
        $host = strtolower($parts['host'] ?? '');
        if ('' === $url || false === $parts || !in_array($scheme, ['http', 'https'], true) || '' === $host || isset($parts['user']) || isset($parts['pass']) || 1 === preg_match('/[\x00-\x20\x7F]/', $url)) {
            throw RequestFailed::refused('The target must be an absolute http or https URL without credentials.');
        }

        return new self($url, $scheme, $host, $parts['port'] ?? ('https' === $scheme ? 443 : 80));
    }

    /**
     * The target of a redirect, resolved against this URL. Only absolute
     * paths and absolute URLs are understood.
     *
     * @throws RequestFailed
     */
    public function resolve(string $location): self
    {
        if (str_starts_with($location, '/') && !str_starts_with($location, '//')) {
            $default = 'https' === $this->scheme ? 443 : 80;

            return self::parse(sprintf('%s://%s%s%s', $this->scheme, $this->host, $this->port === $default ? '' : ':'.$this->port, $location));
        }

        return self::parse($location);
    }

    public function origin(): string
    {
        $default = 'https' === $this->scheme ? 443 : 80;

        return $this->scheme.'://'.$this->host.($this->port === $default ? '' : ':'.$this->port);
    }
}
