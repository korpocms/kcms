<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Http;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class ProblemTest extends TestCase
{
    public function testAProblemIsSentAsProblemJson(): void
    {
        $response = Problem::notFound()->toResponse();

        self::assertSame(404, $response->status);
        self::assertSame('application/problem+json', $response->header('Content-Type'));
        self::assertSame(
            ['type' => 'about:blank', 'title' => 'Not Found', 'status' => 404, 'detail' => 'This operation does not exist.'],
            json_decode($response->body, true),
        );
    }

    public function testBusinessErrorsCarryTheirCode(): void
    {
        $response = Problem::businessError(3, 'The application was already reviewed.')->toResponse();

        self::assertSame(422, $response->status);
        self::assertSame(3, self::body($response->body)['code']);
    }

    public function testOnlyBusinessErrorsCarryACode(): void
    {
        $this->expectException(Unrecoverable::class);

        new Problem(400, 'Bad Request', 'Invalid', code: 3);
    }

    public function testInvalidFieldsAreListedWithTheirPointers(): void
    {
        $response = Problem::badRequest('Invalid fields.', [['pointer' => '/email', 'detail' => 'Not an e-mail address.']])->toResponse();

        self::assertSame([['pointer' => '/email', 'detail' => 'Not an e-mail address.']], self::body($response->body)['errors']);
    }

    public function testMaintenanceAsksClientsToRetry(): void
    {
        $response = Problem::maintenance(20)->toResponse();

        self::assertSame(503, $response->status);
        self::assertSame('20', $response->header('Retry-After'));
    }

    public function testThrottlingAsksClientsToRetry(): void
    {
        $response = Problem::tooManyRequests(60)->toResponse();

        self::assertSame(429, $response->status);
        self::assertSame('60', $response->header('Retry-After'));
    }

    public function testABodyThatIsNoJsonObjectIsAFailure(): void
    {
        foreach ([
            '' => JsonObjectFailure::EmptyBody,
            ' ' => JsonObjectFailure::EmptyBody,
            'not json' => JsonObjectFailure::InvalidJson,
            str_repeat('[', 65).str_repeat(']', 65) => JsonObjectFailure::InvalidJson,
            '[1, 2]' => JsonObjectFailure::NotAnObject,
            '"text"' => JsonObjectFailure::NotAnObject,
            'null' => JsonObjectFailure::NotAnObject,
        ] as $body => $failure) {
            self::assertSame($failure, new Request('POST', '/api/v1/members.get', body: (string) $body)->jsonObject(), var_export($body, true));
        }
    }

    public function testABodyThatIsNoJsonObjectIsABadRequest(): void
    {
        self::assertSame(
            '{"type":"about:blank","title":"Bad Request","status":400,"detail":"The request body must be a JSON object, also when it is empty ({})."}',
            Problem::fromJsonObjectFailure(JsonObjectFailure::EmptyBody)->toResponse()->body,
        );
        self::assertSame('The request body is not valid JSON.', Problem::fromJsonObjectFailure(JsonObjectFailure::InvalidJson)->detail);
        self::assertSame('The request body must be a JSON object.', Problem::fromJsonObjectFailure(JsonObjectFailure::NotAnObject)->detail);
    }

    public function testInvalidRequestBodiesListTheirViolations(): void
    {
        $response = Problem::fromViolations([new RequestViolation('/name', 'is required')])->toResponse();

        self::assertSame(400, $response->status);
        self::assertSame(
            '{"type":"about:blank","title":"Bad Request","status":400,"detail":"The request body does not match the request schema.","errors":[{"pointer":"/name","detail":"is required"}]}',
            $response->body,
        );
    }

    public function testAJsonObjectIsRead(): void
    {
        self::assertSame([], new Request('POST', '/api/v1/a.b', body: '{}')->jsonObject());
        self::assertSame(['id' => 'm-1', 'tags' => ['a']], new Request('POST', '/api/v1/a.b', body: '{"id":"m-1","tags":["a"]}')->jsonObject());
    }

    /**
     * @return array<mixed>
     */
    private static function body(string $json): array
    {
        $body = json_decode($json, true);
        self::assertIsArray($body);

        return $body;
    }
}
