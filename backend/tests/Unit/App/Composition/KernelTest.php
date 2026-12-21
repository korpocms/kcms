<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Composition;

use Kcms\App\Composition\Kernel;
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
        $kernel = new Kernel(
            ConfigurationFixtures::paths(dirname(__DIR__, 5), $this->data->path, 'test-release'),
            documentRoot: $this->data->path,
        );

        self::assertSame(1, $kernel->runCron());
        self::assertStringContainsString('"message":"Cron run failed"', (string) file_get_contents($this->errorLog));
    }
}
