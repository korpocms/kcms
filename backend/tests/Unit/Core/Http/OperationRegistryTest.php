<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Http;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class OperationRegistryTest extends TestCase
{
    public function testAPostToARegisteredOperationReachesItsHandler(): void
    {
        $registry = new OperationRegistry();
        $registry->register('v1/members.get', static fn (): OperationHandler => new EchoHandler('members.get'));

        $response = $registry->dispatch(new Request('POST', '/api/v1/members.get', body: '{}'));

        self::assertSame(200, $response->status);
        self::assertSame('{"handled":"members.get"}', $response->body);
    }

    public function testAnOperationHasTheDefaultBudgetUnlessItDeclaresOne(): void
    {
        $registry = new OperationRegistry();
        $registry->register('v1/members.get', static fn (): OperationHandler => new EchoHandler('members.get'));
        $registry->register('v1/omnisearch.query', static fn (): OperationHandler => new EchoHandler('query'), budget: Budget::of(300));
        $registry->register('v1/files.upload', static fn (): OperationHandler => new EchoHandler('upload'), upload: true, budget: Budget::none());

        self::assertEquals(Budget::default(), $registry->budget('v1/members.get'));
        self::assertEquals(Budget::of(300), $registry->budget('v1/omnisearch.query'));
        self::assertEquals(Budget::none(), $registry->budget('v1/files.upload'));
        self::assertEquals(Budget::default(), $registry->budget('v1/invented.operation'));
        self::assertEquals([
            'v1/members.get' => Budget::default(),
            'v1/omnisearch.query' => Budget::of(300),
            'v1/files.upload' => Budget::none(),
        ], $registry->budgets());
    }

    public function testOnlyTheRequestedControllerIsCreated(): void
    {
        $created = [];
        $registry = new OperationRegistry();
        foreach (['v1/members.get', 'v1/members.list', 'v2/members.get'] as $operation) {
            $registry->register($operation, static function () use ($operation, &$created): OperationHandler {
                $created[] = $operation;

                return new EchoHandler($operation);
            });
        }

        $registry->dispatch(new Request('POST', '/api/v2/members.get', body: '{}'));

        self::assertSame(['v2/members.get'], $created);
    }

    public function testFeatureApiEntriesRegisterTheirRoutes(): void
    {
        $registry = new OperationRegistry();
        $registry->registerRoutes(new class implements ApiRoutes {
            public function registerRoutes(OperationRegistry $operations): void
            {
                $operations->register('v1/access.login', static fn (): OperationHandler => new EchoHandler('login'));
                $operations->register('v1/access.session.get', static fn (): OperationHandler => new EchoHandler('session'));
            }
        });

        self::assertSame(['v1/access.login', 'v1/access.session.get'], $registry->operationIds());
    }

    #[DataProvider('requestsThatReachNoOperation')]
    public function testRequestsThatReachNoOperationGetAProblem(string $method, string $path, int $status): void
    {
        $registry = new OperationRegistry();
        $registry->register('v1/members.get', static fn (): OperationHandler => new EchoHandler('members.get'));

        $response = $registry->dispatch(new Request($method, $path));

        self::assertSame($status, $response->status);
        self::assertSame('application/problem+json', $response->header('Content-Type'));
        if (405 === $status) {
            self::assertSame('POST', $response->header('Allow'));
        }
    }

    /**
     * @return iterable<string, array{string, string, int}>
     */
    public static function requestsThatReachNoOperation(): iterable
    {
        yield 'unknown operation' => ['POST', '/api/v1/members.delete', 404];

        yield 'unknown version' => ['POST', '/api/v3/members.get', 404];

        yield 'path outside the API' => ['POST', '/members.get', 404];

        yield 'GET' => ['GET', '/api/v1/members.get', 405];

        yield 'PUT' => ['PUT', '/api/v1/members.get', 405];

        yield 'GET of an unknown operation' => ['GET', '/api/unknown', 405];
    }

    #[DataProvider('bodyTypes')]
    public function testOnlyUploadsTakeMultipartRequests(string $operation, string $contentType, int $status): void
    {
        $registry = new OperationRegistry();
        $registry->register('v1/members.get', static fn (): OperationHandler => new EchoHandler('members.get'));
        $registry->register('v1/files.upload', static fn (): OperationHandler => new EchoHandler('files.upload'), upload: true);

        $response = $registry->dispatch(new Request('POST', '/api/'.$operation, ['content-type' => $contentType], '{}'));

        self::assertSame($status, $response->status);
        self::assertSame(['v1/files.upload'], $registry->uploadOperationIds());
        if (415 === $status) {
            self::assertSame('application/problem+json', $response->header('Content-Type'));
            self::assertSame(str_contains($operation, 'upload') ? 'multipart/form-data' : 'application/json', $response->header('Accept-Post'));
        }
    }

    /**
     * @return iterable<string, array{string, string, int}>
     */
    public static function bodyTypes(): iterable
    {
        yield 'JSON to an operation' => ['v1/members.get', 'application/json', 200];

        yield 'multipart to an operation' => ['v1/members.get', 'multipart/form-data; boundary=x', 415];

        yield 'multipart in capitals to an operation' => ['v1/members.get', 'Multipart/Form-Data; boundary=x', 415];

        yield 'multipart to an upload' => ['v1/files.upload', 'multipart/form-data; boundary=x', 200];

        yield 'JSON to an upload' => ['v1/files.upload', 'application/json', 415];

        yield 'URL-encoded form to an upload' => ['v1/files.upload', 'application/x-www-form-urlencoded', 415];
    }

    public function testAMultipartRequestCreatesNoControllerOfAnOperation(): void
    {
        $created = false;
        $registry = new OperationRegistry();
        $registry->register('v1/members.get', static function () use (&$created): OperationHandler {
            $created = true;

            return new EchoHandler('members.get');
        });

        $registry->dispatch(new Request('POST', '/api/v1/members.get', ['content-type' => 'multipart/form-data; boundary=x']));

        self::assertFalse($created);
    }

    #[DataProvider('invalidOperationIds')]
    public function testOperationIdsFollowTheRpcConventions(string $operationId): void
    {
        $this->expectException(Unrecoverable::class);

        new OperationRegistry()->register($operationId, static fn (): OperationHandler => new EchoHandler(''));
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function invalidOperationIds(): iterable
    {
        yield 'no version' => ['members.get'];

        yield 'version zero' => ['v0/members.get'];

        yield 'no operation' => ['v1/members'];

        yield 'upper-case feature' => ['v1/Members.get'];

        yield 'leading slash' => ['/v1/members.get'];

        yield 'path prefix' => ['plugins/gallery/v1/albums.list'];
    }

    public function testAnOperationCannotBeRegisteredTwice(): void
    {
        $registry = new OperationRegistry();
        $registry->register('v1/members.get', static fn (): OperationHandler => new EchoHandler(''));

        $this->expectException(Unrecoverable::class);

        $registry->register('v1/members.get', static fn (): OperationHandler => new EchoHandler(''));
    }
}

final readonly class EchoHandler implements OperationHandler
{
    public function __construct(private string $name) {}

    public function handle(Request $request): Response
    {
        return Response::json(['handled' => $this->name]);
    }
}
