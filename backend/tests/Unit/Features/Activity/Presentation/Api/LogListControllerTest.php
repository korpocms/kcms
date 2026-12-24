<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Activity\Presentation\Api;

use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Logging\PublicApi\ReadLogFailure;
use Kcms\Core\Logging\PublicApi\StoredLogEntry;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Activity\Domain\PublicApi\ActivityFacade;
use Kcms\Features\Activity\Domain\PublicApi\ActivityPermission;
use Kcms\Features\Activity\Presentation\Api\Controllers\LogListController;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Activity\Fakes\FixedClock;
use Kcms\Tests\Unit\Features\Activity\Fakes\FixedUserNames;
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
        self::assertFalse($body['namesUnavailable']);
        self::assertIsArray($body['entries']);
        self::assertCount(50, $body['entries']);
        self::assertSame([
            'id' => 60,
            'time' => '2026-12-22T11:00:00+00:00',
            'level' => 'warning',
            'channel' => 'http',
            'message' => 'Request failed',
            'context' => "{\n  \"operation\": \"v1/members.get\"\n}",
            'event' => null,
            'params' => null,
            'actor' => ['id' => '3f1c2a9e-0000-4000-8000-000000000001', 'name' => 'Anna Alt'],
            'correlation' => str_repeat('c', 32),
            'expiresAt' => '2027-03-22T10:00:00+00:00',
        ], $body['entries'][0]);
        [$query] = $reader->queries;
        self::assertSame('2026-12-15T10:00:00+00:00', $query->from?->format(\DATE_ATOM));
        self::assertNull($query->to);
        self::assertSame('http', $query->channel);
    }

    public function testContextAndParamsAreIndentedJsonText(): void
    {
        $reader = new InMemoryLogReader([new StoredLogEntry(
            1,
            new \DateTimeImmutable('2026-12-22T10:00:00+00:00'),
            'info',
            'members',
            'Member renamed',
            ['member' => 'm-1', 'path' => '/members/m-1', 'changes' => ['fields' => ['name', 'status'], 'counts' => []]],
            'members.renamed',
            ['from' => 'Müller'],
            null,
            str_repeat('c', 32),
            new \DateTimeImmutable('2027-03-22T10:00:00+00:00'),
        ), new StoredLogEntry(
            2,
            new \DateTimeImmutable('2026-12-22T10:01:00+00:00'),
            'info',
            'http',
            'Request served',
            [],
            null,
            null,
            'b41e0000-0000-4000-8000-000000009a07',
            str_repeat('d', 32),
            new \DateTimeImmutable('2027-03-22T10:01:00+00:00'),
        )]);

        $entries = self::body(self::handle($reader, ['minLevel' => 'debug']))['entries'];

        self::assertIsArray($entries);
        self::assertIsArray($entries[1]);
        self::assertSame(<<<'JSON'
            {
              "member": "m-1",
              "path": "/members/m-1",
              "changes": {
                "fields": [
                  "name",
                  "status"
                ],
                "counts": []
              }
            }
            JSON, $entries[1]['context']);
        self::assertSame("{\n  \"from\": \"Müller\"\n}", $entries[1]['params']);
        self::assertNull($entries[1]['actor']);
        self::assertIsArray($entries[0]);
        self::assertSame('{}', $entries[0]['context']);
        self::assertNull($entries[0]['params']);
        self::assertSame(['id' => 'b41e0000-0000-4000-8000-000000009a07', 'name' => null], $entries[0]['actor'], 'A user without a name was deleted.');
    }

    public function testAnyCorrelationTextReachesTheReader(): void
    {
        $reader = new InMemoryLogReader();

        $response = self::handle($reader, ['minLevel' => 'info', 'correlation' => 'not-hex']);

        self::assertSame(200, $response->status);
        self::assertSame([], self::body($response)['entries']);
        [$query] = $reader->queries;
        self::assertSame('not-hex', $query->correlation);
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

        yield 'empty correlation' => [['minLevel' => 'info', 'correlation' => ''], ['/correlation']];

        yield 'long correlation' => [['minLevel' => 'info', 'correlation' => str_repeat('c', 129)], ['/correlation']];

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

    public function testAFailedNameLookupIsAnsweredWithoutNames(): void
    {
        $response = self::handle(new InMemoryLogReader(InMemoryLogReader::entries(2)), ['minLevel' => 'warning'], names: new FixedUserNames([], unavailable: true));

        self::assertSame(200, $response->status);
        $body = self::body($response);
        self::assertTrue($body['namesUnavailable']);
        self::assertIsArray($body['entries']);
        self::assertIsArray($body['entries'][0]);
        self::assertSame(['id' => '3f1c2a9e-0000-4000-8000-000000000001', 'name' => null], $body['entries'][0]['actor']);
    }

    public function testAnUnreadableLogIsAnInternalError(): void
    {
        self::assertSame(500, self::handle(new InMemoryLogReader(failure: ReadLogFailure::QueryFailed), ['minLevel' => 'info'])->status);
    }

    /**
     * @param array<string, mixed> $body
     */
    private static function handle(InMemoryLogReader $reader, array $body, ?Principal $principal = null, ?FixedUserNames $names = null): Response
    {
        $security = new Security(new NullLogger());
        $security->authenticate($principal ?? Principal::user(TestUserReference::of('u-1'), [ActivityPermission::ReadLog->value]));
        $controller = new LogListController(new ActivityFacade($reader, $security, new NullLogger(), $names ?? new FixedUserNames(['3f1c2a9e-0000-4000-8000-000000000001' => 'Anna Alt']), new FixedClock()));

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
