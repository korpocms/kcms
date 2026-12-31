<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\DataAccess;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Features\Packages\DataAccess\FileUpdateModeStore;
use Kcms\Features\Packages\Domain\Model\UpdateMode;
use Kcms\Features\Packages\Domain\Ports\ReadUpdateModeFailure;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class FileUpdateModeStoreTest extends TestCase
{
    private TemporaryDirectory $temporary;

    private ConfigurationStore $configuration;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
        $this->configuration = new ConfigurationStore($this->temporary->path);
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testWithoutAFileUpdatesAreAutomatic(): void
    {
        self::assertSame(UpdateMode::Automatic, $this->read());
    }

    public function testTheStoredModeIsRead(): void
    {
        self::assertNull($this->configuration->write('updates', ['mode' => 'manual']));

        self::assertSame(UpdateMode::Manual, $this->read());
    }

    public function testAnUnknownModeIsInvalid(): void
    {
        self::assertNull($this->configuration->write('updates', ['mode' => 'sometimes']));

        self::assertSame(ReadUpdateModeFailure::FileInvalid, $this->read());
    }

    private function read(): ReadUpdateModeFailure|UpdateMode
    {
        return new FileUpdateModeStore($this->configuration, new NullLogger())->read();
    }
}
