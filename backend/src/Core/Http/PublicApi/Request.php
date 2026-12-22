<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * An incoming HTTP request.
 */
final readonly class Request
{
    public const int DEFAULT_MAX_BODY_BYTES = 1048576;

    /**
     * @param string                $method        upper case, such as "POST"
     * @param string                $path          the URL path without query string, such as "/api/v1/access.login"
     * @param array<string, string> $headers       header values by lower-case name
     * @param string                $scheme        "http" or "https", as the web server reports it
     * @param bool                  $bodyTooLarge  whether the body exceeded the limit and was cut off
     * @param null|string           $remoteAddress the address of the connecting client as the web server reports it (REMOTE_ADDR);
     *                                             proxy headers such as X-Forwarded-For are never read, because any client can send them
     */
    public function __construct(
        public string $method,
        public string $path,
        public array $headers = [],
        public string $body = '',
        public string $scheme = 'https',
        public bool $bodyTooLarge = false,
        public ?string $remoteAddress = null,
    ) {}

    /**
     * The request PHP received, with a body of at most the given size.
     */
    public static function fromGlobals(int $maxBodyBytes = self::DEFAULT_MAX_BODY_BYTES): self
    {
        $server = $_SERVER;
        $headers = [];
        foreach ($server as $name => $value) {
            if (!is_string($value)) {
                continue;
            }
            if (str_starts_with($name, 'HTTP_')) {
                $headers[strtolower(str_replace('_', '-', substr($name, 5)))] = $value;
            } elseif (in_array($name, ['CONTENT_TYPE', 'CONTENT_LENGTH'], true)) {
                $headers[strtolower(str_replace('_', '-', $name))] = $value;
            }
        }

        $uri = is_string($server['REQUEST_URI'] ?? null) ? $server['REQUEST_URI'] : '/';
        $path = parse_url($uri, PHP_URL_PATH);
        $method = is_string($server['REQUEST_METHOD'] ?? null) ? strtoupper($server['REQUEST_METHOD']) : 'GET';
        $https = $server['HTTPS'] ?? '';

        $body = '';
        $tooLarge = (int) ($headers['content-length'] ?? 0) > $maxBodyBytes;
        if (!$tooLarge && !in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
            $body = (string) file_get_contents('php://input', false, null, 0, max(0, $maxBodyBytes) + 1);
            $tooLarge = strlen($body) > $maxBodyBytes;
        }

        return new self(
            method: $method,
            path: is_string($path) && '' !== $path ? $path : '/',
            headers: $headers,
            body: $tooLarge ? '' : $body,
            scheme: is_string($https) && '' !== $https && 'off' !== strtolower($https) ? 'https' : 'http',
            bodyTooLarge: $tooLarge,
            remoteAddress: is_string($server['REMOTE_ADDR'] ?? null) && '' !== $server['REMOTE_ADDR'] ? $server['REMOTE_ADDR'] : null,
        );
    }

    public function header(string $name): ?string
    {
        return $this->headers[strtolower($name)] ?? null;
    }

    /**
     * A cookie from the Cookie header. Names are read as sent: PHP's
     * $_COOKIE would turn the dots and spaces of a name into underscores.
     */
    public function cookie(string $name): ?string
    {
        foreach (explode(';', $this->header('cookie') ?? '') as $pair) {
            $parts = explode('=', $pair, 2);
            if (2 === count($parts) && trim($parts[0]) === $name) {
                return trim($parts[1]);
            }
        }

        return null;
    }

    /**
     * The origin this request was sent to, such as "https://verein.example",
     * built from the scheme and the Host header.
     */
    public function ownOrigin(): ?string
    {
        $host = $this->header('host');

        return null === $host || '' === $host ? null : $this->scheme.'://'.$host;
    }

    /**
     * Whether the request was sent to the developer's own machine:
     * localhost, 127.0.0.1, [::1], or a name ending in .localhost.
     */
    public function isLocalHost(): bool
    {
        $host = strtolower(preg_replace('/:\d+$/', '', $this->header('host') ?? '') ?? '');

        return in_array($host, ['localhost', '127.0.0.1', '[::1]'], true) || str_ends_with($host, '.localhost');
    }

    /**
     * The origin to hand out in links that must only be used over HTTPS:
     * the own origin with https, except for plain HTTP on the developer's
     * own machine.
     */
    public function secureOrigin(): ?string
    {
        $host = $this->header('host');
        if (null === $host || '' === $host) {
            return null;
        }

        return ('http' === $this->scheme && $this->isLocalHost() ? 'http' : 'https').'://'.$host;
    }

    /**
     * The body as a JSON object (ADR 032).
     *
     * @return array<string, mixed>|JsonObjectFailure
     */
    #[\NoDiscard]
    public function jsonObject(): array|JsonObjectFailure
    {
        if ('' === trim($this->body)) {
            return JsonObjectFailure::EmptyBody;
        }

        try {
            $value = json_decode($this->body, false, 64, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return JsonObjectFailure::InvalidJson;
        }
        if (!$value instanceof \stdClass) {
            return JsonObjectFailure::NotAnObject;
        }

        try {
            $decoded = json_decode($this->body, true, 64, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            throw new Unrecoverable('a body that decodes as an object also decodes as an array', $e);
        }

        $object = [];
        foreach ((array) $decoded as $key => $item) {
            $object[(string) $key] = $item;
        }

        return $object;
    }
}
