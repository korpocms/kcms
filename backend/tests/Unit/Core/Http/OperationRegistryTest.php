<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Http;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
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

    #[DataProvider('invalidOperationIds')]
    public function testOperationIdsFollowTheRpcConventions(string $operationId): void
    {
        $this->expectException(\InvalidArgumentException::class);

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

        yield 'plugin without area operation' => ['plugins/gallery/v1/albums'];
    }

    public function testPluginOperationsAreMountedUnderThePluginId(): void
    {
        $registry = new OperationRegistry();
        $registry->register('plugins/gallery/v1/albums.list', static fn (): OperationHandler => new EchoHandler('albums'));

        self::assertSame(200, $registry->dispatch(new Request('POST', '/api/plugins/gallery/v1/albums.list', body: '{}'))->status);
    }

    public function testAnOperationCannotBeRegisteredTwice(): void
    {
        $registry = new OperationRegistry();
        $registry->register('v1/members.get', static fn (): OperationHandler => new EchoHandler(''));

        $this->expectException(\LogicException::class);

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
