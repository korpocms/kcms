<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * An HTTP response. Changes return a new response.
 */
final readonly class Response
{
    private const int JSON_FLAGS = JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE;

    /**
     * @param list<array{string, string}> $headers name and value; a name may repeat, as Set-Cookie does
     */
    public function __construct(
        public int $status = 200,
        public array $headers = [],
        public string $body = '',
    ) {}

    /**
     * A JSON object response (ADR 032). An empty array is sent as {}.
     *
     * @param array<string, mixed> $data
     */
    public static function json(array $data, int $status = 200): self
    {
        return new self(
            $status,
            [['Content-Type', 'application/json; charset=utf-8']],
            json_encode([] === $data ? new \stdClass() : $data, self::JSON_FLAGS),
        );
    }

    /**
     * A JSON object response from a model generated from the OpenAPI spec
     * (ADR 029).
     */
    public static function model(\JsonSerializable $model, int $status = 200): self
    {
        return new self(
            $status,
            [['Content-Type', 'application/json; charset=utf-8']],
            json_encode($model, self::JSON_FLAGS),
        );
    }

    public static function html(string $html, int $status = 200): self
    {
        return new self($status, [['Content-Type', 'text/html; charset=utf-8']], $html);
    }

    public function withHeader(string $name, string $value): self
    {
        if (1 !== preg_match('/^[A-Za-z0-9-]+$/', $name) || 1 === preg_match('/[\r\n]/', $value)) {
            throw new \InvalidArgumentException(sprintf('Invalid header "%s".', $name));
        }
        $headers = array_values(array_filter(
            $this->headers,
            static fn (array $header): bool => 0 !== strcasecmp($header[0], $name),
        ));
        $headers[] = [$name, $value];

        return new self($this->status, $headers, $this->body);
    }

    public function withCookie(Cookie $cookie): self
    {
        return new self($this->status, [...$this->headers, ['Set-Cookie', $cookie->headerValue()]], $this->body);
    }

    public function header(string $name): ?string
    {
        foreach ($this->headers as [$headerName, $value]) {
            if (0 === strcasecmp($headerName, $name)) {
                return $value;
            }
        }

        return null;
    }

    /**
     * Sends status, headers, and body to the client. The body is left out
     * for HEAD requests.
     */
    public function send(bool $withBody = true): void
    {
        if (!headers_sent()) {
            http_response_code($this->status);
            foreach ($this->headers as [$name, $value]) {
                header($name.': '.$value, false);
            }
        }
        if ($withBody) {
            echo $this->body;
        }
    }
}
