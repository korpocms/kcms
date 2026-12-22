<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Presentation;

use Kcms\App\Presentation\ContentRouter;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Tests\Unit\App\Presentation\Fixtures\StubContentEntry;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\AbstractLogger;
use Psr\Log\NullLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class ContentRouterTest extends TestCase
{
    /**
     * @param null|array{string, string} $expected
     */
    #[DataProvider('paths')]
    public function testPathsAreSplitIntoPrefixAndRest(string $path, ?array $expected): void
    {
        self::assertSame($expected, ContentRouter::split($path));
    }

    /**
     * @return iterable<string, array{string, null|array{string, string}}>
     */
    public static function paths(): iterable
    {
        yield 'prefix and rest' => ['/content/files/f-1/Bericht.pdf', ['files', 'f-1/Bericht.pdf']];

        yield 'a rest of one segment' => ['/content/activity/export.csv', ['activity', 'export.csv']];

        yield 'a trailing slash stays in the rest' => ['/content/files/f-1/', ['files', 'f-1/']];

        yield 'encoded segments stay encoded' => ['/content/files/f-1/Haushalt%202026%2FQ1.xlsx', ['files', 'f-1/Haushalt%202026%2FQ1.xlsx']];

        yield 'dots inside a name' => ['/content/files/f-1/..hidden', ['files', 'f-1/..hidden']];

        yield 'the entry itself' => ['/content/', null];

        yield 'no trailing slash after the entry' => ['/content', null];

        yield 'a prefix without rest' => ['/content/files', null];

        yield 'a prefix with an empty rest' => ['/content/files/', null];

        yield 'an empty prefix' => ['/content//f-1/Bericht.pdf', null];

        yield 'another entry' => ['/feeds/events.ics', null];

        yield 'a path that only starts like the entry' => ['/contents/files/f-1', null];

        yield 'a parent segment' => ['/content/files/../x', null];

        yield 'a parent segment at the end' => ['/content/files/f-1/..', null];

        yield 'a current segment' => ['/content/files/./x', null];

        yield 'an encoded parent segment' => ['/content/files/f-1/%2e%2E/x', null];

        yield 'a half-encoded parent segment' => ['/content/files/.%2e', null];
    }

    public function testTheEntryOfThePrefixGetsTheRest(): void
    {
        $files = new StubContentEntry('files');
        $activity = new StubContentEntry('activity');
        $log = new ContentLog();

        $response = new ContentRouter([$files, $activity], $log)->route(new Request('GET', '/content/files/f-1/Haushalt%202026.xlsx'));

        self::assertSame(200, $response->status);
        self::assertSame('f-1/Haushalt%202026.xlsx', $response->body);
        self::assertSame(['f-1/Haushalt%202026.xlsx'], $files->rests);
        self::assertSame([], $activity->rests);
        self::assertSame([['info', 'Content request handled', ['method' => 'GET', 'prefix' => 'files', 'status' => 200]]], $log->records, 'The log names the prefix, never the rest.');
    }

    public function testAnUnknownPrefixIsNotFound(): void
    {
        $log = new ContentLog();

        $response = new ContentRouter([new StubContentEntry('files')], $log)->route(new Request('GET', '/content/media/m-1/logo.png'));

        self::assertSame(404, $response->status);
        self::assertSame('application/problem+json', $response->header('Content-Type'));
        self::assertSame([['info', 'Content request handled', ['method' => 'GET', 'prefix' => null, 'status' => 404]]], $log->records);
    }

    public function testAnEncodedPrefixIsNotMatched(): void
    {
        $files = new StubContentEntry('files');

        self::assertSame(404, new ContentRouter([$files], new NullLogger())->route(new Request('GET', '/content/fil%65s/f-1/a.pdf'))->status);
        self::assertSame([], $files->rests);
    }

    public function testAPathTraversalNeverReachesAnEntry(): void
    {
        $files = new StubContentEntry('files');
        $router = new ContentRouter([$files], new NullLogger());

        self::assertSame(404, $router->route(new Request('GET', '/content/files/../x'))->status);
        self::assertSame(404, $router->route(new Request('GET', '/content/files/f-1/%2E%2E/%2E%2E/config.php'))->status);
        self::assertSame([], $files->rests);
    }

    public function testEveryResponseIsNeverSniffedAndPrivateByDefault(): void
    {
        $noStore = new StubContentEntry('activity', static fn (): Response => new Response(200, [['Cache-Control', 'no-store']], 'export'));
        $router = new ContentRouter([new StubContentEntry('files'), $noStore], new NullLogger());

        $found = $router->route(new Request('GET', '/content/files/f-1/a.pdf'));
        $missing = $router->route(new Request('GET', '/content/unknown/x'));
        $owned = $router->route(new Request('GET', '/content/activity/export.csv'));

        self::assertSame(['nosniff', 'private'], [$found->header('X-Content-Type-Options'), $found->header('Cache-Control')]);
        self::assertSame(['nosniff', 'private'], [$missing->header('X-Content-Type-Options'), $missing->header('Cache-Control')]);
        self::assertSame(['nosniff', 'no-store'], [$owned->header('X-Content-Type-Options'), $owned->header('Cache-Control')], 'An owner may forbid storing.');
    }

    public function testAPrefixRegisteredTwiceIsABug(): void
    {
        $this->expectException(Unrecoverable::class);
        $this->expectExceptionMessage('"files" is registered twice');

        new ContentRouter([new StubContentEntry('files'), new StubContentEntry('files')], new NullLogger());
    }

    #[DataProvider('invalidPrefixes')]
    public function testAnInvalidPrefixIsABug(string $prefix): void
    {
        $this->expectException(Unrecoverable::class);

        new ContentRouter([new StubContentEntry($prefix)], new NullLogger());
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function invalidPrefixes(): iterable
    {
        yield 'empty' => [''];

        yield 'upper case' => ['Files'];

        yield 'a slash' => ['files/private'];

        yield 'a leading hyphen' => ['-files'];

        yield 'a trailing hyphen' => ['files-'];

        yield 'a dot' => ['.'];
    }

    public function testPrefixesWithHyphensAndDigitsAreValid(): void
    {
        $entry = new StubContentEntry('log-export2');

        self::assertSame(200, new ContentRouter([$entry], new NullLogger())->route(new Request('GET', '/content/log-export2/2026.csv'))->status);
    }
}

final class ContentLog extends AbstractLogger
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
