<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Presentation;

use Kcms\App\Presentation\ApiRouter;
use Kcms\App\Presentation\AuthenticateFailure;
use Kcms\App\Presentation\RequestAuthenticator;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Core\Http\PublicApi\OriginCheck;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use PHPUnit\Framework\TestCase;
use Psr\Log\AbstractLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class ApiRouterTest extends TestCase
{
    private const array SAME_ORIGIN = ['host' => 'verein.example', 'origin' => 'https://verein.example'];

    private RecordingLogger $logger;

    private CountingAuthenticator $authenticator;

    protected function setUp(): void
    {
        $this->logger = new RecordingLogger();
        $this->authenticator = new CountingAuthenticator();
    }

    public function testAnOperationIsDispatchedAndLogged(): void
    {
        $response = $this->router()->handle(new Request('POST', '/api/v1/members.get', self::SAME_ORIGIN, '{}'));

        self::assertSame(200, $response->status);
        self::assertSame([['info', 'API request handled', ['method' => 'POST', 'operation' => 'v1/members.get', 'status' => 200]]], $this->logger->records);
    }

    public function testTheHealthCheckAnswersGet(): void
    {
        $router = $this->router();

        self::assertSame('{"status":"ok"}', $router->handle(new Request('GET', '/api/health'))->body);
        self::assertSame(405, $router->handle(new Request('POST', '/api/health', self::SAME_ORIGIN))->status);
    }

    public function testRequestsFromOtherOriginsAreForbidden(): void
    {
        $response = $this->router()->handle(new Request('POST', '/api/v1/members.get', ['host' => 'verein.example', 'origin' => 'https://evil.example'], '{}'));

        self::assertSame(403, $response->status);
        self::assertSame('application/problem+json', $response->header('Content-Type'));
        self::assertSame(0, $this->authenticator->calls);
    }

    public function testThePrincipalIsAuthenticatedBeforeDispatch(): void
    {
        $this->router()->handle(new Request('POST', '/api/v1/members.get', self::SAME_ORIGIN, '{}'));

        self::assertSame(1, $this->authenticator->calls);
    }

    public function testAnUnresolvedPrincipalIsLoggedButNotShown(): void
    {
        $this->authenticator->failure = AuthenticateFailure::DatabaseFailed;

        $response = $this->router()->handle(new Request('POST', '/api/v1/members.get', self::SAME_ORIGIN, '{}'));

        self::assertSame(500, $response->status);
        self::assertSame('{"type":"about:blank","title":"Internal Server Error","status":500,"detail":"An unexpected error occurred."}', $response->body);
        self::assertSame(['error', 'API request failed', ['failure' => AuthenticateFailure::DatabaseFailed]], $this->logger->records[0]);
    }

    public function testTooLargeBodiesAreRejected(): void
    {
        self::assertSame(413, $this->router()->handle(new Request('POST', '/api/v1/members.get', self::SAME_ORIGIN, bodyTooLarge: true))->status);
    }

    public function testUploadsPassTheOriginCheckToo(): void
    {
        $multipart = ['content-type' => 'multipart/form-data; boundary=x'];
        $foreign = new Request('POST', '/api/v1/members.photo.upload', ['host' => 'verein.example', 'origin' => 'https://evil.example', ...$multipart]);
        $own = new Request('POST', '/api/v1/members.photo.upload', [...self::SAME_ORIGIN, ...$multipart]);

        self::assertSame(403, $this->router()->handle($foreign)->status);
        self::assertSame(0, $this->authenticator->calls);
        self::assertSame(200, $this->router()->handle($own)->status);
        self::assertSame(1, $this->authenticator->calls);
    }

    public function testMultipartRequestsReachOnlyUploads(): void
    {
        $response = $this->router()->handle(new Request('POST', '/api/v1/members.get', [...self::SAME_ORIGIN, 'content-type' => 'multipart/form-data; boundary=x']));

        self::assertSame(415, $response->status);
    }

    public function testProblemsReturnedByControllersAreSent(): void
    {
        $response = $this->router()->handle(new Request('POST', '/api/v1/members.update', self::SAME_ORIGIN, '{}'));

        self::assertSame(422, $response->status);
        self::assertStringContainsString('"code":7', $response->body);
    }

    public function testCrashesAreLeftToTheCrashHandler(): void
    {
        $this->expectExceptionObject(new \RuntimeException('SQLSTATE[42S02] table missing'));

        $this->router()->handle(new Request('POST', '/api/v1/members.delete', self::SAME_ORIGIN, '{}'));
    }

    private function router(): ApiRouter
    {
        $operations = new OperationRegistry();
        $operations->register('v1/members.get', static fn (): OperationHandler => new CallbackHandler(static fn (): Response => Response::json(['id' => 'm-1'])));
        $operations->register('v1/members.update', static fn (): OperationHandler => new CallbackHandler(static fn (): Response => Problem::businessError(7, 'Member is locked.')->toResponse()));
        $operations->register('v1/members.photo.upload', static fn (): OperationHandler => new CallbackHandler(static fn (): Response => Response::json(['uploaded' => true])), upload: true);
        $operations->register('v1/members.delete', static fn (): OperationHandler => new CallbackHandler(static fn (): Response => throw new \RuntimeException('SQLSTATE[42S02] table missing')));

        return new ApiRouter(
            $operations,
            new OriginCheck(['https://verein.example']),
            new CallbackHandler(static fn (): Response => Response::json(['status' => 'ok'])),
            $this->authenticator,
            $this->logger,
        );
    }
}

final readonly class CallbackHandler implements OperationHandler
{
    /**
     * @param \Closure(): Response $callback
     */
    public function __construct(private \Closure $callback) {}

    public function handle(Request $request): Response
    {
        return ($this->callback)();
    }
}

final class CountingAuthenticator implements RequestAuthenticator
{
    public int $calls = 0;

    public ?AuthenticateFailure $failure = null;

    public function authenticate(Request $request): ?AuthenticateFailure
    {
        ++$this->calls;

        return $this->failure;
    }
}

final class RecordingLogger extends AbstractLogger
{
    /** @var list<array{mixed, string, array<mixed>}> */
    public array $records = [];

    /**
     * @param array<mixed> $context
     */
    public function log(mixed $level, string|\Stringable $message, array $context = []): void
    {
        $this->records[] = [$level, (string) $message, $context];
    }
}
