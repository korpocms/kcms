<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Composition;

use Kcms\App\Composition\Kernel;
use Kcms\App\Composition\OpenKernelFailure;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Tests\Unit\App\Presentation\Fixtures\StubContentEntry;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class KernelTest extends TestCase
{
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
