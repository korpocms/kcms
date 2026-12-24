<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Activity\Presentation\Content;

use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Logging\PublicApi\ReadLogFailure;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Activity\Domain\PublicApi\ActivityFacade;
use Kcms\Features\Activity\Domain\PublicApi\ActivityPermission;
use Kcms\Features\Activity\Presentation\Content\ActivityContentEntry;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Activity\Fakes\FixedClock;
use Kcms\Tests\Unit\Features\Activity\Fakes\FixedUserNames;
use Kcms\Tests\Unit\Features\Activity\Fakes\InMemoryLogReader;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The export of the technical log below /content/activity/, from the
 * address to the response.
 *
 * @internal
 *
 * @coversNothing
 */
final class ActivityContentEntryTest extends TestCase
{
    private const string NAME = 'kcms-log-20261215-20261221.jsonl';

    public function testTheEntryAnswersBelowActivity(): void
    {
        self::assertSame('activity', self::entry(new InMemoryLogReader())->prefix());
    }

    public function testAnExportIsADownloadThatNoCacheKeeps(): void
    {
        $response = self::respond(new InMemoryLogReader(InMemoryLogReader::entries(2)), self::NAME, 'minLevel=warning');

        self::assertSame(200, $response->status);
        self::assertSame('application/x-ndjson; charset=utf-8', $response->header('Content-Type'));
        self::assertSame('attachment; filename="kcms-log-20261222-20261222.jsonl"', $response->header('Content-Disposition'));
        self::assertSame('no-store', $response->header('Cache-Control'));
        self::assertNull($response->header('Kcms-Export-Cut-Off'));
        self::assertSame(2, substr_count($response->body, "\n"));
        self::assertStringStartsWith('{"id":2,', $response->body);
    }

    public function testACutExportNamesItsOldestEntry(): void
    {
        $response = self::respond(new InMemoryLogReader(InMemoryLogReader::entries(10_001)), self::NAME, 'minLevel=warning');

        self::assertSame(200, $response->status);
        self::assertSame('2026-12-22T10:02:00Z', $response->header('Kcms-Export-Cut-Off'));
    }

    public function testTheFilterOfTheQueryReachesTheReader(): void
    {
        $reader = new InMemoryLogReader();

        $response = self::respond($reader, 'kcms-log-%E2%80%A6.jsonl', 'minLevel=error&channel=plugin%3Agallery&from=2026-12-14T23%3A00%3A00.000Z&to=2026-12-21T23:00:00%2B00:00&correlation='.str_repeat('a', 32));

        self::assertSame(200, $response->status);
        [$query] = $reader->queries;
        self::assertSame(['emergency', 'alert', 'critical', 'error'], $query->levels);
        self::assertSame('plugin:gallery', $query->channel);
        self::assertSame('2026-12-14T23:00:00+00:00', $query->from?->format(\DATE_ATOM));
        self::assertSame('2026-12-21T23:00:00+00:00', $query->to?->format(\DATE_ATOM));
        self::assertSame(str_repeat('a', 32), $query->correlation);
        self::assertSame('attachment; filename="kcms-log-20261215-20261221.jsonl"', $response->header('Content-Disposition'));
    }

    public function testAnyCorrelationTextReachesTheReader(): void
    {
        $reader = new InMemoryLogReader();

        $response = self::respond($reader, self::NAME, 'minLevel=warning&correlation=req%20abc-123');

        self::assertSame(200, $response->status);
        [$query] = $reader->queries;
        self::assertSame('req abc-123', $query->correlation);
    }

    public function testAnAnonymousCallerIsAskedToLogIn(): void
    {
        $response = self::respond(new InMemoryLogReader(), self::NAME, 'minLevel=warning', Principal::anonymous());

        self::assertSame(401, $response->status);
    }

    public function testAUserWithoutThePermissionFindsNothing(): void
    {
        $response = self::respond(new InMemoryLogReader(), self::NAME, 'minLevel=warning', Principal::user(TestUserReference::of('u-1'), [ActivityPermission::ReadEvents->value]));

        self::assertSame(404, $response->status);
    }

    public function testAnUnreadableLogIsUnavailable(): void
    {
        $response = self::respond(new InMemoryLogReader(failure: ReadLogFailure::StoreUnreachable), self::NAME, 'minLevel=warning');

        self::assertSame(503, $response->status);
    }

    #[DataProvider('invalidAddresses')]
    public function testAnInvalidAddressFindsNothing(string $rest, string $query): void
    {
        $reader = new InMemoryLogReader();

        $response = self::respond($reader, $rest, $query);

        self::assertSame(404, $response->status);
        self::assertSame([], $reader->queries);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function invalidAddresses(): iterable
    {
        yield 'another file name' => ['export.jsonl', 'minLevel=warning'];

        yield 'another extension' => ['kcms-log-1.json', 'minLevel=warning'];

        yield 'two segments' => ['kcms-log-1.jsonl/more', 'minLevel=warning'];

        yield 'an encoded slash' => ['kcms-log-a%2Fb.jsonl', 'minLevel=warning'];

        yield 'no query' => [self::NAME, ''];

        yield 'no level' => [self::NAME, 'channel=http'];

        yield 'an unknown level' => [self::NAME, 'minLevel=fatal'];

        yield 'an unknown key' => [self::NAME, 'minLevel=warning&download'];

        yield 'a repeated key' => [self::NAME, 'minLevel=warning&minLevel=error'];

        yield 'an empty channel' => [self::NAME, 'minLevel=warning&channel='];

        yield 'a long channel' => [self::NAME, 'minLevel=warning&channel='.str_repeat('a', 65)];

        yield 'a day instead of a time' => [self::NAME, 'minLevel=warning&from=2026-12-15'];

        yield 'an invalid to' => [self::NAME, 'minLevel=warning&to=yesterday'];

        yield 'an empty correlation' => [self::NAME, 'minLevel=warning&correlation='];

        yield 'a long correlation' => [self::NAME, 'minLevel=warning&correlation='.str_repeat('a', 129)];
    }

    private static function respond(InMemoryLogReader $reader, string $rest, string $query, ?Principal $principal = null): Response
    {
        return self::entry($reader, $principal)->respond($rest, new Request('GET', '/content/activity/'.$rest, query: $query));
    }

    private static function entry(InMemoryLogReader $reader, ?Principal $principal = null): ActivityContentEntry
    {
        $security = new Security(new NullLogger());
        $security->authenticate($principal ?? Principal::user(TestUserReference::of('u-1'), [ActivityPermission::ReadLog->value]));

        return new ActivityContentEntry(new ActivityFacade($reader, $security, new NullLogger(), new FixedUserNames(), new FixedClock()));
    }
}
