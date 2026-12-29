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
     * @param string                  $method            upper case, such as "POST"
     * @param string                  $path              the URL path without query string, such as "/api/v1/access.login"
     * @param array<string, string>   $headers           header values by lower-case name
     * @param string                  $scheme            "http" or "https", as the web server reports it
     * @param bool                    $bodyTooLarge      whether the body exceeded the limit and was cut off
     * @param null|string             $remoteAddress     the address of the connecting client as the web server reports it (REMOTE_ADDR);
     *                                                   proxy headers such as X-Forwarded-For are never read, because any client can send them
     * @param array<string, string>   $formFields        the text fields of a multipart/form-data request, as PHP parsed them ($_POST)
     * @param array<string, FormFile> $formFiles         the file fields of a multipart/form-data request, as PHP received them ($_FILES)
     * @param bool                    $multipartTooLarge whether a multipart request exceeded post_max_size, so PHP dropped all its fields and files
     * @param string                  $query             the query string of the URL without "?", still percent-encoded, such as "download" or "a=1&b=2"
     */
    public function __construct(
        public string $method,
        public string $path,
        public array $headers = [],
        public string $body = '',
        public string $scheme = 'https',
        public bool $bodyTooLarge = false,
        public ?string $remoteAddress = null,
        public array $formFields = [],
        public array $formFiles = [],
        public bool $multipartTooLarge = false,
        public string $query = '',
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

        $authorization = self::authorizationOf($server);
        if (null !== $authorization) {
            $headers['authorization'] = $authorization;
        }

        $uri = is_string($server['REQUEST_URI'] ?? null) ? $server['REQUEST_URI'] : '/';
        $path = parse_url($uri, PHP_URL_PATH);
        $query = parse_url($uri, PHP_URL_QUERY);
        $method = is_string($server['REQUEST_METHOD'] ?? null) ? strtoupper($server['REQUEST_METHOD']) : 'GET';
        $https = $server['HTTPS'] ?? '';

        $body = '';
        $length = (int) ($headers['content-length'] ?? 0);
        // PHP parses a multipart body itself, within post_max_size, and
        // leaves php://input empty; the operation decides what it accepts.
        $multipart = 'POST' === $method && self::isMultipartType($headers['content-type'] ?? '');
        $tooLarge = !$multipart && $length > $maxBodyBytes;
        if (!$multipart && !$tooLarge && !in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
            $body = (string) file_get_contents('php://input', false, null, 0, max(0, $maxBodyBytes) + 1);
            $tooLarge = strlen($body) > $maxBodyBytes;
        }
        $postMaxSize = UploadLimit::postMaxSize();

        return new self(
            method: $method,
            path: is_string($path) && '' !== $path ? $path : '/',
            headers: $headers,
            body: $tooLarge ? '' : $body,
            scheme: is_string($https) && '' !== $https && 'off' !== strtolower($https) ? 'https' : 'http',
            bodyTooLarge: $tooLarge,
            remoteAddress: is_string($server['REMOTE_ADDR'] ?? null) && '' !== $server['REMOTE_ADDR'] ? $server['REMOTE_ADDR'] : null,
            formFields: $multipart ? self::formFieldsOf($_POST) : [],
            formFiles: $multipart ? self::formFilesOf($_FILES) : [],
            // PHP drops every field of a body above post_max_size and
            // only warns; an empty request of that length is the sign.
            multipartTooLarge: $multipart && [] === $_POST && [] === $_FILES && $postMaxSize > 0 && $length > $postMaxSize,
            query: is_string($query) ? $query : '',
        );
    }

    /**
     * Whether the request is a multipart/form-data request, as uploads are
     * sent.
     */
    public function isMultipart(): bool
    {
        return self::isMultipartType($this->header('content-type') ?? '');
    }

    /**
     * Whether the request is a plain HTML form as browsers send it.
     */
    public function isUrlEncodedForm(): bool
    {
        return 'application/x-www-form-urlencoded' === strtolower(trim(explode(';', $this->header('content-type') ?? '', 2)[0]));
    }

    /**
     * The fields of an application/x-www-form-urlencoded body by name, as
     * valid UTF-8. Unlike $_POST, names stay as sent, every value is a
     * text, and the last of several fields with one name counts.
     *
     * @return array<array-key, string>
     */
    public function urlEncodedFields(): array
    {
        $fields = [];
        foreach ($this->isUrlEncodedForm() ? explode('&', $this->body) : [] as $pair) {
            [$name, $value] = [...explode('=', $pair, 2), ''];
            $fields[urldecode($name)] = mb_scrub(urldecode($value), 'UTF-8');
        }

        return $fields;
    }

    /**
     * The file of a field of a multipart/form-data request.
     */
    #[\NoDiscard]
    public function uploadedFile(string $field): UploadedFile|UploadedFileFailure
    {
        if (!$this->isMultipart()) {
            return UploadedFileFailure::NotMultipart;
        }
        if ($this->multipartTooLarge) {
            return UploadedFileFailure::TooLarge;
        }
        $file = $this->formFiles[$field] ?? null;
        if (null === $file) {
            return UploadedFileFailure::Missing;
        }

        return match ($file->error) {
            UPLOAD_ERR_OK => new UploadedFile($file->clientName, $file->temporaryPath, $file->size),
            UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => UploadedFileFailure::TooLarge,
            UPLOAD_ERR_PARTIAL => UploadedFileFailure::Partial,
            UPLOAD_ERR_NO_FILE => UploadedFileFailure::Missing,
            default => UploadedFileFailure::Failed,
        };
    }

    /**
     * A text field of a multipart/form-data request as a JSON object, as
     * uploads send the data that goes with the file.
     *
     * @return array<string, mixed>|MultipartJsonFailure
     */
    #[\NoDiscard]
    public function multipartJson(string $field): array|MultipartJsonFailure
    {
        if (!$this->isMultipart()) {
            return MultipartJsonFailure::NotMultipart;
        }
        if ($this->multipartTooLarge) {
            return MultipartJsonFailure::TooLarge;
        }
        $value = $this->formFields[$field] ?? null;
        if (null === $value) {
            return MultipartJsonFailure::Missing;
        }

        $object = self::decodeObject($value);

        return match ($object) {
            JsonObjectFailure::EmptyBody, JsonObjectFailure::InvalidJson => MultipartJsonFailure::InvalidJson,
            JsonObjectFailure::NotAnObject => MultipartJsonFailure::NotAnObject,
            default => $object,
        };
    }

    /**
     * Whether the query string has the parameter, with or without a value,
     * such as "download" in "?download" or "?download=1".
     */
    public function hasQueryParameter(string $name): bool
    {
        foreach (explode('&', $this->query) as $pair) {
            if ('' !== $pair && rawurldecode(str_replace('+', ' ', explode('=', $pair, 2)[0])) === $name) {
                return true;
            }
        }

        return false;
    }

    public function header(string $name): ?string
    {
        return $this->headers[strtolower($name)] ?? null;
    }

    /**
     * Whether the If-None-Match header names the entity tag, given with
     * its quotes, so the client has the content already. The comparison
     * is weak (RFC 9110, section 13.1.2): "W/" prefixes are ignored.
     */
    public function matchesEntityTag(string $tag): bool
    {
        foreach (explode(',', $this->header('if-none-match') ?? '') as $candidate) {
            $candidate = trim($candidate);
            if ('*' === $candidate || $tag === (str_starts_with($candidate, 'W/') ? substr($candidate, 2) : $candidate)) {
                return true;
            }
        }

        return false;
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
     * The password of a Basic Authorization header (RFC 7617), or null if
     * the header is missing or malformed. It is a secret: never log it or
     * the header.
     */
    public function basicPassword(): ?string
    {
        if (1 !== preg_match('/^Basic +([^ ]+)$/Di', trim($this->header('authorization') ?? ''), $match)) {
            return null;
        }
        $credentials = base64_decode($match[1], true);
        // A username has no colon, a password may have several.
        $parts = false === $credentials ? [] : explode(':', $credentials, 2);

        return $parts[1] ?? null;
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
        return self::decodeObject($this->body);
    }

    /**
     * @return array<string, mixed>|JsonObjectFailure
     */
    #[\NoDiscard]
    private static function decodeObject(string $json): array|JsonObjectFailure
    {
        if ('' === trim($json)) {
            return JsonObjectFailure::EmptyBody;
        }

        try {
            $value = json_decode($json, false, 64, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return JsonObjectFailure::InvalidJson;
        }
        if (!$value instanceof \stdClass) {
            return JsonObjectFailure::NotAnObject;
        }

        try {
            $decoded = json_decode($json, true, 64, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            throw new Unrecoverable('a body that decodes as an object also decodes as an array', $e);
        }

        $object = [];
        foreach ((array) $decoded as $key => $item) {
            $object[(string) $key] = $item;
        }

        return $object;
    }

    /**
     * The Authorization header under the names servers give it: Apache
     * prefixes the variable of a rewrite rule with REDIRECT_ on every
     * internal redirect, and PHP as an Apache module may offer only the
     * parts of a Basic login.
     *
     * @param array<mixed> $server
     */
    private static function authorizationOf(#[\SensitiveParameter] array $server): ?string
    {
        foreach (['HTTP_AUTHORIZATION', 'REDIRECT_HTTP_AUTHORIZATION', 'REDIRECT_REDIRECT_HTTP_AUTHORIZATION'] as $name) {
            $value = $server[$name] ?? null;
            if (is_string($value) && '' !== $value) {
                return $value;
            }
        }
        $user = $server['PHP_AUTH_USER'] ?? null;
        $password = $server['PHP_AUTH_PW'] ?? null;

        return is_string($user) && is_string($password) ? 'Basic '.base64_encode($user.':'.$password) : null;
    }

    private static function isMultipartType(string $contentType): bool
    {
        return 'multipart/form-data' === strtolower(trim(explode(';', $contentType, 2)[0]));
    }

    /**
     * The text fields PHP parsed. A field sent as a list, such as
     * "name[]", is left out: no operation reads one.
     *
     * @param array<mixed> $post
     *
     * @return array<string, string>
     */
    private static function formFieldsOf(array $post): array
    {
        $fields = [];
        foreach ($post as $name => $value) {
            if (is_string($value)) {
                $fields[(string) $name] = $value;
            }
        }

        return $fields;
    }

    /**
     * The files PHP received. A field sent as a list of files is left out:
     * every upload sends one file per request. A temporary path PHP did
     * not create for this request is treated as a failed upload.
     *
     * @param array<mixed> $files
     *
     * @return array<string, FormFile>
     */
    private static function formFilesOf(array $files): array
    {
        $received = [];
        foreach ($files as $name => $file) {
            if (!is_array($file) || !is_string($file['name'] ?? null) || !is_string($file['tmp_name'] ?? null) || !is_int($file['size'] ?? null) || !is_int($file['error'] ?? null)) {
                continue;
            }
            $error = UPLOAD_ERR_OK === $file['error'] && !is_uploaded_file($file['tmp_name']) ? UPLOAD_ERR_CANT_WRITE : $file['error'];
            $received[(string) $name] = new FormFile($file['name'], $file['tmp_name'], $file['size'], $error);
        }

        return $received;
    }
}
