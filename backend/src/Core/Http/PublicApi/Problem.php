<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * An error response in the problem details format of RFC 9457
 * (application/problem+json), with the extensions of ADR 032: "code" for
 * business errors (422) and "errors" for invalid request fields (400),
 * which a business error about the content of an uploaded file may carry
 * too, pointing into the file.
 *
 * Title and detail are for people; clients never parse them. They never
 * contain stack traces, SQL, or internal paths.
 */
final readonly class Problem
{
    public const string CONTENT_TYPE = 'application/problem+json';

    /**
     * @param list<array{pointer: string, detail: string}> $errors  invalid request fields with their JSON pointers
     * @param array<string, string>                        $headers extra response headers, such as Retry-After
     */
    public function __construct(
        public int $status,
        public string $title,
        public string $detail,
        public ?int $code = null,
        public array $errors = [],
        public array $headers = [],
    ) {
        if ($status < 400 || $status > 599) {
            throw new Unrecoverable(sprintf('Problems have an error status, but %d is none.', $status));
        }
        if (null !== $code && 422 !== $status) {
            throw new Unrecoverable('only business errors (422) carry a code');
        }
    }

    /**
     * @param list<array{pointer: string, detail: string}> $errors
     */
    public static function badRequest(string $detail, array $errors = []): self
    {
        return new self(400, 'Bad Request', $detail, errors: $errors);
    }

    /**
     * A request body that is no JSON object (ADR 032).
     */
    public static function fromJsonObjectFailure(JsonObjectFailure $failure): self
    {
        return self::badRequest(match ($failure) {
            JsonObjectFailure::EmptyBody => 'The request body must be a JSON object, also when it is empty ({}).',
            JsonObjectFailure::InvalidJson => 'The request body is not valid JSON.',
            JsonObjectFailure::NotAnObject => 'The request body must be a JSON object.',
        });
    }

    /**
     * A request body that does not match its request schema (ADR 032),
     * with every invalid field, as the generated hydrators report them.
     *
     * @param list<RequestViolation> $violations
     */
    public static function fromViolations(array $violations): self
    {
        return self::badRequest(
            'The request body does not match the request schema.',
            array_map(static fn (RequestViolation $violation): array => ['pointer' => $violation->pointer, 'detail' => $violation->detail], $violations),
        );
    }

    public static function unauthorized(string $detail = 'This operation needs a session.'): self
    {
        return new self(401, 'Unauthorized', $detail);
    }

    public static function forbidden(string $detail = 'You do not have the permission for this operation.'): self
    {
        return new self(403, 'Forbidden', $detail);
    }

    /**
     * A failed permission check (ADR 027), as the facade failure of
     * Security::require() reports it: 401 for an anonymous principal,
     * which a session might give the permission, 403 for a user. The
     * permission name is not revealed.
     */
    public static function permissionDenied(bool $principalIsAnonymous): self
    {
        return $principalIsAnonymous ? self::unauthorized() : self::forbidden();
    }

    public static function notFound(string $detail = 'This operation does not exist.'): self
    {
        return new self(404, 'Not Found', $detail);
    }

    /**
     * @param list<string> $allowed
     */
    public static function methodNotAllowed(array $allowed = ['POST']): self
    {
        return new self(405, 'Method Not Allowed', sprintf('Use %s.', implode(' or ', $allowed)), headers: ['Allow' => implode(', ', $allowed)]);
    }

    public static function payloadTooLarge(): self
    {
        return new self(413, 'Content Too Large', 'The request body is too large.');
    }

    /**
     * A body of a type the operation does not take: JSON for every
     * operation, multipart/form-data for uploads (ADR 032).
     */
    public static function unsupportedMediaType(string $accepted): self
    {
        return new self(415, 'Unsupported Media Type', sprintf('Send this operation as %s.', $accepted), headers: ['Accept-Post' => $accepted]);
    }

    /**
     * A multipart form field that holds no JSON object, such as the data
     * that goes with an uploaded file.
     */
    public static function fromMultipartJsonFailure(MultipartJsonFailure $failure, string $field): self
    {
        return match ($failure) {
            MultipartJsonFailure::TooLarge => self::payloadTooLarge(),
            MultipartJsonFailure::NotMultipart => self::unsupportedMediaType('multipart/form-data'),
            MultipartJsonFailure::Missing => self::badRequest(sprintf('The request needs the form field "%s" with a JSON object.', $field)),
            MultipartJsonFailure::InvalidJson => self::badRequest(sprintf('The form field "%s" is not valid JSON.', $field)),
            MultipartJsonFailure::NotAnObject => self::badRequest(sprintf('The form field "%s" must be a JSON object.', $field)),
        };
    }

    /**
     * A business error with the code the spec defines for it (ADR 032).
     */
    public static function businessError(int $code, string $detail): self
    {
        return new self(422, 'Unprocessable Content', $detail, code: $code);
    }

    public static function tooManyRequests(int $retryAfterSeconds): self
    {
        return new self(429, 'Too Many Requests', 'Too many attempts. Try again later.', headers: ['Retry-After' => (string) max(1, $retryAfterSeconds)]);
    }

    public static function internalError(): self
    {
        return new self(500, 'Internal Server Error', 'An unexpected error occurred.');
    }

    /**
     * The installation is paused, for example during an update (ADR 018).
     */
    public static function maintenance(int $retryAfterSeconds): self
    {
        return new self(503, 'Service Unavailable', 'The installation is being maintained. Try again shortly.', headers: ['Retry-After' => (string) max(1, $retryAfterSeconds)]);
    }

    public function toResponse(): Response
    {
        $body = [
            'type' => 'about:blank',
            'title' => $this->title,
            'status' => $this->status,
            'detail' => $this->detail,
        ];
        if (null !== $this->code) {
            $body['code'] = $this->code;
        }
        if ([] !== $this->errors) {
            $body['errors'] = $this->errors;
        }

        $response = Response::json($body, $this->status)->withHeader('Content-Type', self::CONTENT_TYPE);
        foreach ($this->headers as $name => $value) {
            $response = $response->withHeader($name, $value);
        }

        return $response;
    }
}
