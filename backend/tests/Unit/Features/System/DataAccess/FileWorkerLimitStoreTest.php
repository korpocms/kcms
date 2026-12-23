<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\System\DataAccess;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Features\System\DataAccess\FileWorkerLimitStore;
use Kcms\Features\System\Domain\Model\WorkerLimitLookup;
use Kcms\Features\System\Domain\Ports\ReadWorkerLimitFailure;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The worker limit of ADR 045 in config/performance.php.
 *
 * @internal
 *
 * @coversNothing
 */
final class FileWorkerLimitStoreTest extends TestCase
{
    private TemporaryDirectory $temporary;

    private FileWorkerLimitStore $store;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
        $this->store = new FileWorkerLimitStore(new ConfigurationStore($this->temporary->path), new NullLogger());
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testWithoutAFileNoLimitIsSet(): void
    {
        self::assertEquals(new WorkerLimitLookup(null), $this->store->read());
    }

    public function testTheLimitIsWrittenAndRemovedWithItsFile(): void
    {
        self::assertNull($this->store->save(4));
        self::assertEquals(new WorkerLimitLookup(4), $this->store->read());
        self::assertSame(['workerLimit' => 4], require $this->temporary->path.'/performance.php');

        self::assertNull($this->store->save(null));
        self::assertEquals(new WorkerLimitLookup(null), $this->store->read());
        self::assertFileDoesNotExist($this->temporary->path.'/performance.php');
        self::assertNull($this->store->save(null), 'Removing a limit that is not set is no failure.');
    }

    #[DataProvider('invalidFiles')]
    public function testAStoredLimitOutsideOneToSixtyFourIsInvalid(string $source): void
    {
        mkdir($this->temporary->path);
        file_put_contents($this->temporary->path.'/performance.php', $source);

        self::assertSame(ReadWorkerLimitFailure::FileInvalid, $this->store->read());
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function invalidFiles(): iterable
    {
        yield 'zero' => ["<?php\n\nreturn ['workerLimit' => 0];\n"];

        yield 'too many' => ["<?php\n\nreturn ['workerLimit' => 65];\n"];

        yield 'text' => ["<?php\n\nreturn ['workerLimit' => '4'];\n"];

        yield 'no array' => ["<?php\n\nreturn 4;\n"];
    }
}
