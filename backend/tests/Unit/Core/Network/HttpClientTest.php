<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Network;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Network\PublicApi\DownloadError;
use Kcms\Core\Network\PublicApi\ForInstallationFailure;
use Kcms\Core\Network\PublicApi\GetError;
use Kcms\Core\Network\PublicApi\HttpClient;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\TestCase;

/**
 * The failures the client returns before it sends anything. Transfers are
 * covered by the update tests against the test repository.
 *
 * @internal
 *
 * @coversNothing
 */
final class HttpClientTest extends TestCase
{
    private TemporaryDirectory $temporary;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
        mkdir($this->temporary->path);
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testAnInvalidUrlIsRefused(): void
    {
        self::assertSame(GetError::InvalidUrl, self::client([])->get('ftp://packages.example/index.json', 1024));
    }

    public function testTheGuardRefusesTheTarget(): void
    {
        self::assertSame(GetError::NotHttps, self::client(['93.184.216.34'])->get('http://packages.example/index.json', 1024));
        self::assertSame(GetError::OwnOrigin, self::client(['93.184.216.34'], ['https://verein.example'])->get('https://verein.example/api/health', 1024));
        self::assertSame(GetError::NonPublicAddress, self::client(['10.0.0.5'])->get('https://packages.example/index.json', 1024));
        self::assertSame(GetError::HostNotResolved, self::client([])->get('https://nowhere.example/index.json', 1024));
    }

    public function testAFailedDownloadLeavesNoFile(): void
    {
        $file = $this->temporary->path.'/package.zip';

        self::assertSame(DownloadError::NonPublicAddress, self::client(['10.0.0.5'])->download('https://packages.example/package.zip', $file, 1024));
        self::assertFileDoesNotExist($file);
    }

    public function testADownloadToAnUnwritablePathFails(): void
    {
        self::assertSame(DownloadError::FileNotOpened, self::client(['93.184.216.34'])->download('https://packages.example/package.zip', $this->temporary->path.'/missing/package.zip', 1024));
    }

    public function testAnInvalidNetworkConfigurationIsReported(): void
    {
        $paths = ConfigurationFixtures::paths('/srv/kcms/code', $this->temporary->path.'/data', '1.0.0');
        $store = new ConfigurationStore($paths->configDirectory());
        self::assertNull($store->write('network', ['allowedPrivateHosts' => ['http://repository']]));

        self::assertSame(ForInstallationFailure::AllowedPrivateHostsInvalid, HttpClient::forInstallation(new InstallationConfiguration($paths, $store, [])));
    }

    public function testTheInstallationClientIsConfigured(): void
    {
        $paths = ConfigurationFixtures::paths('/srv/kcms/code', $this->temporary->path.'/data', '1.0.0');

        self::assertInstanceOf(HttpClient::class, HttpClient::forInstallation(new InstallationConfiguration($paths, new ConfigurationStore($paths->configDirectory()), [])));
    }

    /**
     * @param list<string> $addresses  what every host resolves to
     * @param list<string> $ownOrigins
     */
    private static function client(array $addresses, array $ownOrigins = []): HttpClient
    {
        return new HttpClient($ownOrigins, [], 'marker', static fn (string $host): array => $addresses);
    }
}
