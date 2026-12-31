<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Composition;

use Kcms\App\Composition\FailedBoot;
use Kcms\App\Composition\Kernel;
use Kcms\App\Composition\OpenKernelFailure;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Performance\PublicApi\RequestStart;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Features\Association\Domain\PublicApi\AssociationTheme;
use Kcms\Features\System\Domain\PublicApi\SystemPermission;
use Kcms\Tests\Unit\App\Presentation\Fixtures\StubContentEntry;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class KernelTest extends TestCase
{
    /** The figures of a request log entry (ADR 045). */
    private const array FIGURES = ['startedAt', 'durationMs', 'databaseMs', 'queries', 'peakMemoryKb'];

    private TemporaryDirectory $data;

    private string $errorLog;

    private string $previousErrorLog;

    protected function setUp(): void
    {
        $this->data = new TemporaryDirectory();
        mkdir($this->data->path.'/config', 0o777, true);
        $this->errorLog = $this->data->path.'/error.log';
        $this->previousErrorLog = (string) ini_get('error_log');
        ini_set('error_log', $this->errorLog);
    }

    protected function tearDown(): void
    {
        ini_set('error_log', $this->previousErrorLog);
        $this->data->remove();
    }

    public function testCrashedCronRunIsLoggedWithExitCodeOne(): void
    {
        // Without a database the log falls back to the PHP error log.
        file_put_contents($this->data->path.'/config/installation.php', 'not a configuration file');
        $kernel = Kernel::open(
            ConfigurationFixtures::paths(dirname(__DIR__, 5), $this->data->path, 'test-release'),
            documentRoot: $this->data->path,
        );
        self::assertInstanceOf(Kernel::class, $kernel);

        self::assertSame(1, $kernel->runCron());
        self::assertStringContainsString('"message":"Cron run failed"', (string) file_get_contents($this->errorLog));
    }

    public function testAnInvalidConfigurationKeepsTheKernelClosed(): void
    {
        file_put_contents($this->data->path.'/config/instance.php', 'not a configuration file');

        self::assertSame(OpenKernelFailure::ConfigurationInvalid, Kernel::open($this->paths(), documentRoot: $this->data->path));
        self::assertStringContainsString('kcms Invalid installation configuration: Kcms\Core\Configuration\PublicApi\DebugFailure::FileMalformed.', (string) file_get_contents($this->errorLog));
    }

    public function testAnInvalidPathsFileEndsTheCronRunWithExitCodeOne(): void
    {
        self::assertSame(1, Kernel::fromPathsFile(['code' => '/var/www/html'], $this->data->path)->runCron());
        self::assertStringContainsString('kcms Invalid paths file: MissingDataEntry.', (string) file_get_contents($this->errorLog));
    }

    public function testAnUnreadableUpdatePauseFailsTheRequest(): void
    {
        mkdir($this->data->path.'/tmp');
        file_put_contents($this->data->path.'/tmp/update-pause.php', 'not a configuration file');
        $kernel = Kernel::open($this->paths(), documentRoot: $this->data->path);
        self::assertInstanceOf(Kernel::class, $kernel);

        $api = $kernel->respondToApi(new Request('POST', '/api/v1/system.tick', ['content-type' => 'application/json'], '{}'));
        $page = $kernel->respondToPublicPage(new Request('GET', '/'));
        $kernel->log()->flush();

        self::assertSame([500, 500], [$api->status, $page->status]);
        self::assertSame(Problem::internalError()->toResponse()->body, $api->body);
        self::assertSame(2, substr_count((string) file_get_contents($this->errorLog), '"message":"Request failed"'));
    }

    public function testThePublicPageBeforeTheSetupHasTheProductTitle(): void
    {
        $page = $this->kernel()->respondToPublicPage(new Request('GET', '/'));

        self::assertSame(200, $page->status);
        self::assertStringContainsString('<title>KC Management System</title>', $page->body);
    }

    public function testContentAnswersOnlyGetAndHead(): void
    {
        $response = $this->kernel()->respondToContent(new Request('POST', '/content/stub/x'), [new StubContentEntry()]);

        self::assertSame(405, $response->status);
        self::assertSame('GET, HEAD', $response->header('Allow'));
        self::assertSame('nosniff', $response->header('X-Content-Type-Options'));
    }

    public function testContentIsUnavailableUntilTheSetupIsFinished(): void
    {
        $entry = new StubContentEntry();

        $response = $this->kernel()->respondToContent(new Request('GET', '/content/stub/x'), [$entry]);

        self::assertSame(503, $response->status);
        self::assertSame([], $entry->rests);
    }

    public function testContentIsUnavailableDuringTheUpdatePause(): void
    {
        self::assertNull(new ConfigurationStore($this->data->path.'/config')->write('installation', ['progress' => 'installed']));
        $kernel = $this->kernel();
        self::assertNull($kernel->configuration()->writeUpdatePause(5));
        $entry = new StubContentEntry();

        $response = $kernel->respondToContent(new Request('GET', '/content/stub/x'), [$entry]);

        self::assertSame(503, $response->status);
        self::assertSame('5', $response->header('Retry-After'));
        self::assertSame([], $entry->rests);
    }

    #[DataProvider('themes')]
    public function testEveryThemeHasItsStyleSheet(AssociationTheme $theme): void
    {
        $this->writeInstance(['theme' => $theme->value]);

        self::assertTheme($theme->value, $this->kernel()->respondToContent(self::themeRequest()));
    }

    /**
     * @return iterable<string, array{AssociationTheme}>
     */
    public static function themes(): iterable
    {
        foreach (AssociationTheme::cases() as $theme) {
            yield $theme->value => [$theme];
        }
    }

    public function testTheThemeIsServedBeforeTheSetup(): void
    {
        self::assertTheme('violet', $this->kernel()->respondToContent(self::themeRequest()));
    }

    public function testTheThemeIsServedDuringTheUpdatePause(): void
    {
        $this->markInstalled();
        $this->writeInstance(['theme' => 'green']);
        $kernel = $this->kernel();
        self::assertNull($kernel->configuration()->writeUpdatePause(5));

        self::assertTheme('green', $kernel->respondToContent(self::themeRequest()));
    }

    public function testTheThemeIsServedWhileTheDatabaseIsUnreachable(): void
    {
        $this->markInstalled();
        $this->writeInstance(['theme' => 'green']);
        self::assertNull(new ConfigurationStore($this->data->path.'/config')->write('database', ['host' => 'db.invalid', 'port' => 3306, 'name' => 'kcms', 'user' => 'kcms', 'password' => '']));

        self::assertTheme('green', $this->kernel()->respondToContent(self::themeRequest()));
    }

    /**
     * @param array<string, mixed> $instance
     */
    #[DataProvider('unusableThemes')]
    public function testAnUnusableStoredThemeIsViolet(array $instance): void
    {
        $this->writeInstance($instance);

        self::assertTheme('violet', $this->kernel()->respondToContent(self::themeRequest()));
    }

    /**
     * @return iterable<string, array{array<string, mixed>}>
     */
    public static function unusableThemes(): iterable
    {
        yield 'unknown to this release' => [['theme' => 'plaid']];

        yield 'a path' => [['theme' => '../Theme/green']];

        yield 'no string' => [['theme' => 7]];
    }

    public function testTheThemeIsVioletWhenTheConfigurationCannotBeRead(): void
    {
        file_put_contents($this->data->path.'/config/instance.php', 'not a configuration file');
        self::assertInstanceOf(OpenKernelFailure::class, Kernel::open($this->paths(), documentRoot: $this->data->path));

        $boot = new FailedBoot($this->paths());

        self::assertTheme('violet', $boot->respondToContent(self::themeRequest()));
        self::assertSame(500, $boot->respondToContent(new Request('GET', '/content/files/f-1/Protokoll.pdf'))->status);
        self::assertSame(500, $boot->respondToContent(new Request('POST', '/content/appearance/theme.css'))->status);
        self::assertSame(500, new FailedBoot()->respondToContent(self::themeRequest())->status, 'Without paths nothing can be read.');
    }

    public function testTheThemeStaysWhenOnlyTheDatabaseConfigurationIsBroken(): void
    {
        $this->writeInstance(['theme' => 'green']);
        file_put_contents($this->data->path.'/config/database.php', 'not a configuration file');
        self::assertInstanceOf(OpenKernelFailure::class, Kernel::open($this->paths(), documentRoot: $this->data->path));

        self::assertTheme('green', new FailedBoot($this->paths())->respondToContent(self::themeRequest()));
    }

    public function testAnUnchangedThemeIsNotSentAgain(): void
    {
        $etag = $this->kernel()->respondToContent(self::themeRequest())->header('ETag') ?? '';

        $unchanged = $this->kernel()->respondToContent(self::themeRequest(['if-none-match' => $etag]));
        self::assertSame(304, $unchanged->status);
        self::assertSame('no-cache', $unchanged->header('Cache-Control'));
        self::assertNull($unchanged->file);

        $this->writeInstance(['theme' => 'green']);
        self::assertTheme('green', $this->kernel()->respondToContent(self::themeRequest(['if-none-match' => $etag])));
    }

    public function testOnlyTheStyleSheetOfTheThemeExists(): void
    {
        self::assertSame(404, $this->kernel()->respondToContent(new Request('GET', '/content/appearance/green.css'))->status);
        self::assertSame(405, $this->kernel()->respondToContent(new Request('POST', '/content/appearance/theme.css'))->status);
        self::assertNull($this->kernel()->respondToContent(new Request('HEAD', '/content/appearance/theme.css'))->file);
    }

    public function testTheRequestLogNamesTheTheme(): void
    {
        $this->kernel()->serveContent(self::themeRequest(), static function (): void {});

        self::assertSame([['info', 'request', ['method' => 'GET', 'operation' => 'content:appearance', 'status' => 200]]], $this->requestEntries());
    }

    public function testContactsSyncIsOnlyServedOverHttps(): void
    {
        $this->markInstalled();
        $answer = fn (string $host, string $scheme): int => $this->kernel()->respondToDav(new Request('OPTIONS', '/dav/', ['host' => $host], scheme: $scheme))->status;

        self::assertSame(403, $answer('kcms.test', 'http'));
        self::assertSame(200, $answer('kcms.test', 'https'));
        self::assertSame(200, $answer('localhost:5173', 'http'), 'Local development may use plain HTTP.');
    }

    public function testContactsSyncIsUnavailableUntilTheSetupIsFinished(): void
    {
        foreach (['OPTIONS', 'PROPFIND'] as $method) {
            self::assertSame(503, $this->kernel()->respondToDav(new Request($method, '/dav/'))->status);
        }
    }

    public function testContactsSyncIsUnavailableDuringTheUpdatePause(): void
    {
        $this->markInstalled();
        $kernel = $this->kernel();
        self::assertNull($kernel->configuration()->writeUpdatePause(5));

        foreach (['OPTIONS', 'PROPFIND'] as $method) {
            $response = $kernel->respondToDav(new Request($method, '/dav/books/members/', self::login('u:secret')));

            self::assertSame(503, $response->status);
            self::assertSame('5', $response->header('Retry-After'));
        }
    }

    public function testAnUnreadableUpdatePauseFailsContactsSync(): void
    {
        $this->markInstalled();
        mkdir($this->data->path.'/tmp');
        file_put_contents($this->data->path.'/tmp/update-pause.php', 'not a configuration file');

        self::assertSame(500, $this->kernel()->respondToDav(new Request('PROPFIND', '/dav/books/members/'))->status);
    }

    public function testContactsSyncTellsWhatItOffersWithoutALogin(): void
    {
        $this->markInstalled();

        $response = $this->kernel()->respondToDav(new Request('OPTIONS', '/dav/'));

        self::assertSame(200, $response->status);
        self::assertSame('1, 3, addressbook, calendar-access', $response->header('DAV'));
        self::assertSame('OPTIONS, GET, HEAD, PROPFIND, REPORT', $response->header('Allow'));
        self::assertSame('', $response->body);
    }

    public function testContactsSyncAsksForADevicePassword(): void
    {
        $this->markInstalled();

        foreach (['GET', 'PROPFIND', 'REPORT', 'PUT'] as $method) {
            $missing = $this->kernel()->respondToDav(new Request($method, '/dav/books/members/'));

            self::assertSame(401, $missing->status);
            self::assertSame('Basic realm="KCMS", charset="UTF-8"', $missing->header('WWW-Authenticate'));
            self::assertStringContainsString('No device password was sent.', $missing->body);
        }
    }

    public function testWithoutADatabaseADevicePasswordIsAFailureAndNotUnknown(): void
    {
        $this->markInstalled();

        $response = $this->kernel()->respondToDav(new Request('PROPFIND', '/dav/books/members/', self::login('u:secret')));

        self::assertSame(500, $response->status);
        self::assertNull($response->header('WWW-Authenticate'));
    }

    public function testTheFilesAnswerLikeContactsSyncBeforeTheLogin(): void
    {
        $answer = fn (string $method, string $path, string $scheme = 'https'): Response => $this->kernel()->respondToDav(new Request($method, $path, ['host' => 'kcms.test'], scheme: $scheme));
        self::assertSame(503, $answer('OPTIONS', '/dav/files/')->status);
        $this->markInstalled();

        self::assertSame(403, $answer('OPTIONS', '/dav/files/', 'http')->status);
        foreach (['/dav/files', '/dav/files/', '/dav/files/Kasse/plan.pdf'] as $path) {
            $options = $answer('OPTIONS', $path);
            self::assertSame([200, '1, 3', 'OPTIONS, GET, HEAD, PROPFIND'], [$options->status, $options->header('DAV'), $options->header('Allow')]);
            $missing = $answer('PROPFIND', $path);
            self::assertSame([401, 'Basic realm="KCMS", charset="UTF-8"'], [$missing->status, $missing->header('WWW-Authenticate')]);
        }
        self::assertSame('1, 3, addressbook, calendar-access', $answer('OPTIONS', '/dav/filesystem')->header('DAV'));
        self::assertNull($this->kernel()->configuration()->writeUpdatePause(5));
        self::assertSame(503, $answer('PROPFIND', '/dav/files/')->status);
    }

    public function testTheRequestLogTellsFilesFromContactsSync(): void
    {
        $this->markInstalled();

        $this->kernel()->serveDav(new Request('PROPFIND', '/dav/files/Kasse/Geheim.pdf'), static function (): void {});

        self::assertSame([['info', 'request', ['method' => 'PROPFIND', 'operation' => 'dav:files', 'status' => 401]]], $this->requestEntries());
        self::assertStringNotContainsString('Geheim', (string) file_get_contents($this->errorLog));
    }

    public function testTheDevicePasswordIsNeverLogged(): void
    {
        $this->markInstalled();
        $login = self::login('u:secret-password');

        $this->kernel()->serveDav(new Request('PROPFIND', '/dav/books/members/', $login), static function (): void {});

        self::assertSame([['info', 'request', ['method' => 'PROPFIND', 'operation' => 'dav', 'status' => 500]]], $this->requestEntries());
        $log = (string) file_get_contents($this->errorLog);
        self::assertStringNotContainsString('secret-password', $log);
        self::assertStringNotContainsString(substr($login['authorization'], 6), $log);
        self::assertStringNotContainsString('/dav/books', $log);
    }

    public function testEachEntryPointWritesOneRequestEntryWithItsOperation(): void
    {
        $sent = [];
        $send = static function (Response $response) use (&$sent): void {
            $sent[] = $response->status;
        };
        $stub = [new StubContentEntry()];

        $this->kernel()->serveApi(new Request('POST', '/api/v1/installation.status', ['content-type' => 'application/json'], '{}'), $send);
        $this->kernel()->serveApi(new Request('POST', '/api/v1/invented.operation', ['content-type' => 'application/json'], '{}'), $send);
        $this->kernel()->servePublicPage(new Request('GET', '/'), $send);
        $this->kernel()->serveFeed(new Request('GET', '/feeds/secret-token.ics'), $send);
        $this->kernel()->serveContent(new Request('GET', '/content/stub/Protokoll.pdf'), $send, $stub);
        $this->kernel()->serveContent(new Request('GET', '/content/invented/Protokoll.pdf'), $send, $stub);

        self::assertCount(6, $sent, 'Each request is sent once.');
        self::assertSame([
            ['info', 'request', ['method' => 'POST', 'operation' => 'v1/installation.status', 'status' => $sent[0]]],
            ['info', 'request', ['method' => 'POST', 'operation' => 'api:unknown', 'status' => $sent[1]]],
            ['info', 'request', ['method' => 'GET', 'operation' => 'page', 'status' => $sent[2]]],
            ['info', 'request', ['method' => 'GET', 'operation' => 'feed', 'status' => $sent[3]]],
            ['info', 'request', ['method' => 'GET', 'operation' => 'content:stub', 'status' => $sent[4]]],
            ['info', 'request', ['method' => 'GET', 'operation' => 'content:unknown', 'status' => $sent[5]]],
        ], $this->requestEntries());
        self::assertStringNotContainsString('secret-token', (string) file_get_contents($this->errorLog));
        self::assertStringNotContainsString('Protokoll.pdf', (string) file_get_contents($this->errorLog));
    }

    public function testACrashedRequestStillWritesItsRequestEntry(): void
    {
        self::assertNull(new ConfigurationStore($this->data->path.'/config')->write('installation', ['progress' => 'installed']));
        $status = null;
        $this->kernel()->serveContent(
            new Request('GET', '/content/stub/x'),
            static function (Response $response) use (&$status): void {
                $status = $response->status;
            },
            [new StubContentEntry('stub'), new StubContentEntry('stub')],
        );

        self::assertSame(500, $status, 'A prefix registered twice is a bug.');
        self::assertSame([['info', 'request', ['method' => 'GET', 'operation' => 'unknown', 'status' => 500]]], $this->requestEntries());
    }

    public function testTheRequestEntryHoldsTheFiguresFromTheStart(): void
    {
        $start = new RequestStart(microtime(true) - 2.0);
        $this->kernel()->serveApi(new Request('GET', '/api/health'), static function (): void {}, $start);

        $figures = $this->requestFigures();
        self::assertCount(1, $figures);
        self::assertSame((int) floor($start->unixSeconds * 1000), $figures[0]['startedAt']);
        self::assertGreaterThanOrEqual(2000, $figures[0]['durationMs'], 'The duration counts from the given start.');
        self::assertLessThan(60_000, $figures[0]['durationMs']);
        self::assertSame(0, $figures[0]['databaseMs'], 'No database is configured.');
        self::assertSame(0, $figures[0]['queries']);
        self::assertGreaterThan(0, $figures[0]['peakMemoryKb']);
        self::assertSame([['warning', 'request', ['method' => 'GET', 'operation' => 'api:health', 'status' => 503]]], $this->requestEntries(), 'Two seconds exceed the default budget.');
    }

    public function testOnlyARequestOverItsBudgetIsAWarning(): void
    {
        $send = static function (): void {};
        $slow = new RequestStart(microtime(true) - 1.5);
        $stub = [new StubContentEntry()];

        $this->kernel()->servePublicPage(new Request('GET', '/'), $send);
        $this->kernel()->servePublicPage(new Request('GET', '/'), $send, $slow);
        $this->kernel()->serveFeed(new Request('GET', '/feeds/token.ics'), $send, $slow);
        $this->kernel()->serveDav(new Request('PROPFIND', '/dav/'), $send, $slow);
        $this->kernel()->serveContent(new Request('GET', '/content/stub/Protokoll.pdf'), $send, $stub, $slow);

        self::assertSame(
            ['info', 'warning', 'info', 'info', 'info'],
            array_column($this->requestEntries(), 0),
            'Pages have the default budget of 1000 ms; feeds, contacts sync, and content have none.',
        );
    }

    public function testWithoutADatabaseNoFiguresAreStored(): void
    {
        self::assertNull(new ConfigurationStore($this->data->path.'/config')->write('installation', ['progress' => 'installed']));

        $this->kernel()->servePublicPage(new Request('GET', '/'), static function (): void {});

        self::assertCount(1, $this->requestEntries());
        self::assertStringNotContainsString('"channel":"performance"', (string) file_get_contents($this->errorLog));
    }

    public function testServerTimingIsSentOnlyInDebugMode(): void
    {
        $headers = [];
        $send = static function (Response $response) use (&$headers): void {
            $headers[] = $response->header('Server-Timing');
        };

        $this->kernel()->servePublicPage(new Request('GET', '/'), $send);
        self::assertNull(new ConfigurationStore($this->data->path.'/config')->write('instance', ['debug' => true]));
        $this->kernel()->servePublicPage(new Request('GET', '/'), $send);

        self::assertNull($headers[0], 'Without debug mode, timings are no side channel (ADR 039).');
        self::assertIsString($headers[1]);
        self::assertMatchesRegularExpression('/^app;dur=\d+, db;dur=0;desc="0 queries"$/', $headers[1]);
    }

    public function testServerTimingIsSentToReadersOfTheHealthFigures(): void
    {
        $headers = [];
        $send = static function (Response $response) use (&$headers): void {
            $headers[] = $response->header('Server-Timing');
        };

        foreach ([[], [SystemPermission::ReadInfo->value], [SystemPermission::ReadHealth->value]] as $permissions) {
            $kernel = $this->kernel();
            $kernel->security()->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
            $kernel->servePublicPage(new Request('GET', '/'), $send);
        }

        self::assertSame([null, null], array_slice($headers, 0, 2));
        self::assertIsString($headers[2], 'Readers of the Health page see the same figures there (ADR 045).');
        self::assertMatchesRegularExpression('/^app;dur=\d+, db;dur=0;desc="0 queries"$/', $headers[2]);
    }

    /**
     * @param array<string, string> $headers
     */
    private static function themeRequest(array $headers = []): Request
    {
        return new Request('GET', '/content/appearance/theme.css', $headers);
    }

    private static function assertTheme(string $theme, Response $response): void
    {
        self::assertSame(200, $response->status);
        self::assertSame('text/css; charset=utf-8', $response->header('Content-Type'));
        self::assertSame('no-cache', $response->header('Cache-Control'));
        self::assertStringStartsWith('"'.$theme.'-', $response->header('ETag') ?? '');
        self::assertNotNull($response->file);
        $css = '';
        // The file flushes each chunk, which would pass a plain buffer.
        ob_start(static function (string $chunk) use (&$css): string {
            $css .= $chunk;

            return '';
        });
        $response->send();
        ob_end_flush();
        self::assertStringEqualsFile(dirname(__DIR__, 4).'/src/Features/Association/Presentation/Theme/'.$theme.'.css', $css);
    }

    /**
     * @param array<string, mixed> $values
     */
    private function writeInstance(array $values): void
    {
        self::assertNull(new ConfigurationStore($this->data->path.'/config')->write('instance', $values));
    }

    private function markInstalled(): void
    {
        self::assertNull(new ConfigurationStore($this->data->path.'/config')->write('installation', ['progress' => 'installed']));
    }

    /**
     * @return array{authorization: string}
     */
    private static function login(string $credentials): array
    {
        return ['authorization' => 'Basic '.base64_encode($credentials)];
    }

    /**
     * The request log entries in the PHP error log, the fallback while no
     * database is configured: level, channel, and context without the
     * figures, which requestFigures() returns.
     *
     * @return list<array{mixed, mixed, mixed}>
     */
    private function requestEntries(): array
    {
        $entries = [];
        foreach ($this->requestLogEntries() as $entry) {
            $context = $entry['context'];
            self::assertIsArray($context);
            $entries[] = [$entry['level'], $entry['channel'], array_diff_key($context, array_flip(self::FIGURES))];
        }

        return $entries;
    }

    /**
     * The figures of the request log entries; each is an integer.
     *
     * @return list<array<string, int>>
     */
    private function requestFigures(): array
    {
        $figures = [];
        foreach ($this->requestLogEntries() as $entry) {
            $context = $entry['context'];
            self::assertIsArray($context);
            $entryFigures = [];
            foreach (self::FIGURES as $figure) {
                self::assertIsInt($context[$figure] ?? null, sprintf('The request entry has the figure %s.', $figure));
                $entryFigures[$figure] = $context[$figure];
            }
            $figures[] = $entryFigures;
        }

        return $figures;
    }

    /**
     * @return list<array<mixed>>
     */
    private function requestLogEntries(): array
    {
        $entries = [];
        foreach (file($this->errorLog, FILE_IGNORE_NEW_LINES) ?: [] as $line) {
            $json = strstr($line, 'kcms {');
            $entry = false === $json ? null : json_decode(substr($json, 5), true);
            if (is_array($entry) && 'Request handled' === $entry['message']) {
                $entries[] = $entry;
            }
        }

        return $entries;
    }

    private function kernel(): Kernel
    {
        $kernel = Kernel::open($this->paths(), documentRoot: $this->data->path);
        self::assertInstanceOf(Kernel::class, $kernel);

        return $kernel;
    }

    private function paths(): InstallationPaths
    {
        return ConfigurationFixtures::paths(dirname(__DIR__, 5), $this->data->path, 'test-release');
    }
}
