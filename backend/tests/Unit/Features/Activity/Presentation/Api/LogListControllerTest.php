<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Activity\Presentation\Api;

use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Logging\PublicApi\ReadLogFailure;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Activity\Domain\PublicApi\ActivityFacade;
use Kcms\Features\Activity\Domain\PublicApi\ActivityPermission;
use Kcms\Features\Activity\Presentation\Api\Controllers\LogListController;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Activity\Fakes\InMemoryLogReader;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * v1/activity.log.list from the request body to the response.
 *
 * @internal
 *
 * @coversNothing
 */
final class LogListControllerTest extends TestCase
{
    public function testAPageIsAnsweredWithItsEntriesAndNext(): void
    {
        $reader = new InMemoryLogReader(InMemoryLogReader::entries(60));

        $response = self::handle($reader, ['minLevel' => 'warning', 'from' => '2026-12-15T10:00:00.000Z', 'to' => null, 'channel' => 'http']);

        self::assertSame(200, $response->status);
        $body = self::body($response);
        self::assertSame(11, $body['next']);
        self::assertIsArray($body['entries']);
        self::assertCount(50, $body['entries']);
        self::assertSame([
            'id' => 60,
            'time' => '2026-12-22T11:00:00+00:00',
            'level' => 'warning',
            'channel' => 'http',
            'message' => 'Request failed',
            'event' => null,
            'actor' => '3f1c2a9e-0000-4000-8000-000000000001',
            'correlation' => str_repeat('c', 32),
            'expiresAt' => '2027-03-22T10:00:00+00:00',
        ], $body['entries'][0]);
        [$query] = $reader->queries;
        self::assertSame('2026-12-15T10:00:00+00:00', $query->from?->format(\DATE_ATOM));
        self::assertNull($query->to);
        self::assertSame('http', $query->channel);
    }

    public function testTheLastPageHasNoNext(): void
    {
        $response = self::handle(new InMemoryLogReader(InMemoryLogReader::entries(3)), ['minLevel' => 'debug', 'before' => 3]);

        self::assertSame(200, $response->status);
        self::assertSame(['entries' => 2, 'next' => null], ['entries' => count((array) self::body($response)['entries']), 'next' => self::body($response)['next']]);
    }

    /**
     * @param array<string, mixed> $body
     * @param list<string>         $pointers
     */
    #[DataProvider('invalidBodies')]
    public function testAnInvalidBodyIsABadRequest(array $body, array $pointers): void
    {
        $reader = new InMemoryLogReader();
        $response = self::handle($reader, $body);

        self::assertSame(400, $response->status);
        $errors = self::body($response)['errors'];
        self::assertIsArray($errors);
        self::assertSame($pointers, array_map(static fn (mixed $error): mixed => is_array($error) ? $error['pointer'] : null, $errors));
        self::assertSame([], $reader->queries);
    }

    /**
     * @return iterable<string, array{array<string, mixed>, list<string>}>
     */
    public static function invalidBodies(): iterable
    {
        yield 'no level' => [[], ['/minLevel']];

        yield 'unknown level' => [['minLevel' => 'fatal'], ['/minLevel']];

        yield 'time without zone' => [['minLevel' => 'info', 'from' => '2026-12-15T10:00:00'], ['/from']];

        yield 'too precise time' => [['minLevel' => 'info', 'to' => '2026-12-15T10:00:00.1234567Z'], ['/to']];

        yield 'malformed correlation' => [['minLevel' => 'info', 'correlation' => 'not-hex'], ['/correlation']];

        yield 'before below one' => [['minLevel' => 'info', 'before' => 0], ['/before']];

        yield 'unknown field' => [['minLevel' => 'info', 'page' => 2], ['/page']];
    }

    public function testAUserWithoutThePermissionIsForbidden(): void
    {
        self::assertSame(403, self::handle(new InMemoryLogReader(), ['minLevel' => 'info'], Principal::user(TestUserReference::of('u-1'), []))->status);
    }

    public function testAnAnonymousCallerIsUnauthorized(): void
    {
        self::assertSame(401, self::handle(new InMemoryLogReader(), ['minLevel' => 'info'], Principal::anonymous())->status);
    }

    public function testAnUnreadableLogIsAnInternalError(): void
    {
        self::assertSame(500, self::handle(new InMemoryLogReader(failure: ReadLogFailure::QueryFailed), ['minLevel' => 'info'])->status);
    }

    /**
     * @param array<string, mixed> $body
     */
    private static function handle(InMemoryLogReader $reader, array $body, ?Principal $principal = null): Response
    {
        $security = new Security(new NullLogger());
        $security->authenticate($principal ?? Principal::user(TestUserReference::of('u-1'), [ActivityPermission::ReadLog->value]));
        $controller = new LogListController(new ActivityFacade($reader, $security, new NullLogger()));

        return $controller->handle(new Request('POST', '/api/v1/activity.log.list', ['content-type' => 'application/json'], json_encode((object) $body, JSON_THROW_ON_ERROR)));
    }

    /**
     * @return array<string, mixed>
     */
    private static function body(Response $response): array
    {
        $decoded = json_decode($response->body, true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($decoded);
        $body = [];
        foreach ($decoded as $key => $value) {
            $body[(string) $key] = $value;
        }

        return $body;
    }
}
