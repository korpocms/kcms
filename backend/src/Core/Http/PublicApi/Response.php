<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * An HTTP response. Changes return a new response.
 */
final readonly class Response
{
    private const int JSON_FLAGS = JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE;

    /**
     * @param list<array{string, string}> $headers name and value; a name may repeat, as Set-Cookie does
     * @param null|FileBody               $file    a file on disk that is sent as the body instead of $body
     */
    public function __construct(
        public int $status = 200,
        public array $headers = [],
        public string $body = '',
        public ?FileBody $file = null,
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
            self::encode([] === $data ? new \stdClass() : $data),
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
            self::encode($model),
        );
    }

    public static function html(string $html, int $status = 200): self
    {
        return new self($status, [['Content-Type', 'text/html; charset=utf-8']], $html);
    }

    /**
     * A file on disk, streamed when the response is sent. Answers a GET or
     * HEAD with 200, a single byte range with 206, an unsatisfiable range
     * with 416, and a matching If-None-Match with 304. Several ranges, an
     * invalid Range header, or an If-Range that does not match the ETag
     * get the whole file. The browser never guesses the type (nosniff),
     * no shared cache keeps the file, and a file shown inline runs in a
     * sandbox without scripts or the instance's origin.
     *
     * The caller makes sure the file exists; one that is gone when the
     * response is built is answered with 404.
     *
     * @param string $mediaType    the Content-Type, such as "application/pdf"
     * @param string $downloadName the file name the browser offers, any UTF-8 text
     * @param string $etag         the entity tag without quotes; it changes whenever the bytes do
     */
    public static function file(string $path, string $mediaType, string $downloadName, FileDisposition $disposition, string $etag, Request $request): self
    {
        if (1 !== preg_match('/^[\x21\x23-\x7E]+$/', $etag)) {
            throw new Unrecoverable(sprintf('Entity tags are visible ASCII characters without quotes, but "%s" is not.', $etag));
        }
        $tag = '"'.$etag.'"';
        clearstatcache(true, $path);
        $size = is_file($path) ? @filesize($path) : false;
        if (false === $size) {
            return new self(404, [['Content-Type', 'text/plain; charset=utf-8'], ['X-Content-Type-Options', 'nosniff']], "Not found.\n");
        }

        $validators = [['ETag', $tag], ['Cache-Control', 'private'], ['X-Content-Type-Options', 'nosniff']];
        $conditional = in_array($request->method, ['GET', 'HEAD'], true);
        if ($conditional && self::matchesAny($request->header('if-none-match'), $tag)) {
            return new self(304, $validators);
        }

        $range = $conditional ? self::byteRange($request, $tag, $size) : null;
        if (false === $range) {
            return new self(416, [...$validators, ['Accept-Ranges', 'bytes'], ['Content-Range', sprintf('bytes */%d', $size)]]);
        }
        [$first, $last] = $range ?? [0, $size - 1];
        $length = $last - $first + 1;

        $response = new self(
            null === $range ? 200 : 206,
            [...$validators, ['Accept-Ranges', 'bytes'], ['Content-Length', (string) $length]],
            file: new FileBody($path, $first, $length),
        )
            ->withHeader('Content-Type', $mediaType)
            ->withHeader('Content-Disposition', self::contentDisposition($disposition, $downloadName))
        ;
        if (null !== $range) {
            $response = $response->withHeader('Content-Range', sprintf('bytes %d-%d/%d', $first, $last, $size));
        }

        return FileDisposition::Inline === $disposition ? $response->withHeader('Content-Security-Policy', 'sandbox') : $response;
    }

    public function withHeader(string $name, string $value): self
    {
        if (1 !== preg_match('/^[A-Za-z0-9-]+$/', $name) || 1 === preg_match('/[\r\n]/', $value)) {
            throw new Unrecoverable(sprintf('Header names are tokens and values have no line breaks, but the header "%s" breaks this.', $name));
        }
        $headers = array_values(array_filter(
            $this->headers,
            static fn (array $header): bool => 0 !== strcasecmp($header[0], $name),
        ));
        $headers[] = [$name, $value];

        return new self($this->status, $headers, $this->body, $this->file);
    }

    public function withCookie(Cookie $cookie): self
    {
        return new self($this->status, [...$this->headers, ['Set-Cookie', $cookie->headerValue()]], $this->body, $this->file);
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
     * for HEAD requests. A file body is streamed from disk.
     */
    public function send(bool $withBody = true): void
    {
        if (!headers_sent()) {
            http_response_code($this->status);
            foreach ($this->headers as [$name, $value]) {
                header($name.': '.$value, false);
            }
        }
        if (!$withBody) {
            return;
        }
        if (null !== $this->file) {
            $this->file->send();
        } else {
            echo $this->body;
        }
    }

    /**
     * Whether an If-None-Match header names the entity tag. The comparison
     * is weak (RFC 9110, section 13.1.2): "W/" prefixes are ignored.
     */
    private static function matchesAny(?string $header, string $tag): bool
    {
        if (null === $header) {
            return false;
        }
        foreach (explode(',', $header) as $candidate) {
            $candidate = trim($candidate);
            if ('*' === $candidate || $tag === (str_starts_with($candidate, 'W/') ? substr($candidate, 2) : $candidate)) {
                return true;
            }
        }

        return false;
    }

    /**
     * The single byte range a GET asks for (RFC 9110, section 14), as
     * first and last byte: null for the whole file, false when the range
     * lies outside the file.
     *
     * @return null|array{int, int}|false
     */
    private static function byteRange(Request $request, string $tag, int $size): array|false|null
    {
        $header = $request->header('range');
        $ifRange = $request->header('if-range');
        // If-Range takes the range only while the file is unchanged; KCMS
        // sends no Last-Modified, so a date never matches.
        if (null === $header || (null !== $ifRange && trim($ifRange) !== $tag)) {
            return null;
        }
        if (1 !== preg_match('/^\s*bytes\s*=\s*(\d*)\s*-\s*(\d*)\s*$/i', $header, $match) || ('' === $match[1] && '' === $match[2])) {
            return null;
        }
        if ('' === $match[1]) {
            $suffix = (int) $match[2];
            if (0 === $suffix || 0 === $size) {
                return false;
            }

            return [max(0, $size - $suffix), $size - 1];
        }
        $first = (int) $match[1];
        if ($first >= $size) {
            return false;
        }
        $last = '' === $match[2] ? $size - 1 : min((int) $match[2], $size - 1);

        return $last < $first ? null : [$first, $last];
    }

    /**
     * The Content-Disposition of RFC 6266: a plain ASCII filename for old
     * clients and the full UTF-8 name in filename* (RFC 8187).
     */
    private static function contentDisposition(FileDisposition $disposition, string $name): string
    {
        $fallback = preg_replace('/[^\x20-\x7E]|["\\\%;]/', '_', $name) ?? '';

        return sprintf(
            '%s; filename="%s"; filename*=UTF-8\'\'%s',
            FileDisposition::Inline === $disposition ? 'inline' : 'attachment',
            '' === trim($fallback, ' _') ? 'download' : $fallback,
            rawurlencode($name),
        );
    }

    /**
     * Response data comes from KCMS's own models and from the database,
     * which stores valid UTF-8 only, so it always encodes.
     *
     * @param array<string, mixed>|\JsonSerializable|\stdClass $data
     */
    private static function encode(array|\JsonSerializable|\stdClass $data): string
    {
        try {
            return json_encode($data, self::JSON_FLAGS);
        } catch (\JsonException $e) {
            throw new Unrecoverable('response data is finite, valid UTF-8, and nested less than 512 levels deep', $e);
        }
    }
}
