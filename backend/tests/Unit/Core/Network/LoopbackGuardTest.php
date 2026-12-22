<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Network;

use Kcms\Core\Network\Internal\CheckTargetFailure;
use Kcms\Core\Network\Internal\LoopbackGuard;
use Kcms\Core\Network\Internal\ParseTargetUrlFailure;
use Kcms\Core\Network\Internal\ResolveTargetUrlFailure;
use Kcms\Core\Network\Internal\TargetPolicy;
use Kcms\Core\Network\Internal\TargetUrl;
use Kcms\Core\Network\PublicApi\LoopMarker;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class LoopbackGuardTest extends TestCase
{
    #[DataProvider('nonPublicAddresses')]
    public function testNonPublicAddressesAreNotPublic(string $address): void
    {
        self::assertFalse(LoopbackGuard::isPublicAddress($address));
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function nonPublicAddresses(): iterable
    {
        yield 'IPv4 loopback' => ['127.0.0.1'];

        yield 'IPv4 loopback range' => ['127.8.9.10'];

        yield 'this network' => ['0.0.0.0'];

        yield 'private 10/8' => ['10.1.2.3'];

        yield 'private 172.16/12' => ['172.20.0.5'];

        yield 'private 192.168/16' => ['192.168.1.1'];

        yield 'link-local and cloud metadata' => ['169.254.169.254'];

        yield 'shared address space' => ['100.64.0.1'];

        yield 'documentation' => ['192.0.2.10'];

        yield 'IPv6 loopback' => ['::1'];

        yield 'IPv6 unspecified' => ['::'];

        yield 'IPv6 unique local' => ['fd00::1'];

        yield 'IPv6 link-local' => ['fe80::1'];

        yield 'IPv4-mapped loopback' => ['::ffff:127.0.0.1'];

        yield 'IPv4-mapped private' => ['::ffff:10.0.0.1'];

        yield 'NAT64 of a private address' => ['64:ff9b::a00:1'];

        yield '6to4 of a private address' => ['2002:a00:1::1'];

        yield 'not an address' => ['example.org'];
    }

    public function testGlobalAddressesArePublic(): void
    {
        self::assertTrue(LoopbackGuard::isPublicAddress('93.184.216.34'));
        self::assertTrue(LoopbackGuard::isPublicAddress('2606:2800:220:1:248:1893:25c8:1946'));
        self::assertTrue(LoopbackGuard::isPublicAddress('::ffff:93.184.216.34'));
    }

    public function testAPublicHostIsAllowedAndPinnedToItsAddresses(): void
    {
        $guard = self::guard(resolve: ['93.184.216.34', '2606:2800:220:1:248:1893:25c8:1946']);

        self::assertSame(['93.184.216.34', '2606:2800:220:1:248:1893:25c8:1946'], $guard->check(self::url('https://packages.example/index.json')));
    }

    public function testAHostWithOneNonPublicAddressIsRefused(): void
    {
        self::assertSame(CheckTargetFailure::NonPublicAddress, self::guard(resolve: ['93.184.216.34', '10.0.0.5'])->check(self::url('https://packages.example/index.json')));
    }

    public function testLocalhostIsRefused(): void
    {
        self::assertSame(CheckTargetFailure::NonPublicAddress, self::guard(resolve: ['127.0.0.1'])->check(self::url('https://localhost/')));
    }

    public function testAnIpLiteralIsCheckedWithoutResolving(): void
    {
        self::assertSame(CheckTargetFailure::NonPublicAddress, self::guard(resolve: ['93.184.216.34'])->check(self::url('https://169.254.169.254/latest/meta-data')));
    }

    public function testAnIpv6LiteralIsCheckedWithoutResolving(): void
    {
        self::assertSame(CheckTargetFailure::NonPublicAddress, self::guard(resolve: ['93.184.216.34'])->check(self::url('https://[::1]:8443/')));
    }

    public function testTheInstanceOwnOriginIsRefusedEvenIfPublic(): void
    {
        self::assertSame(CheckTargetFailure::OwnOrigin, self::guard(resolve: ['93.184.216.34'], ownOrigins: ['https://verein.example'])->check(self::url('https://Verein.example/api/health')));
    }

    public function testPlainHttpIsRefused(): void
    {
        self::assertSame(CheckTargetFailure::NotHttps, self::guard(resolve: ['93.184.216.34'])->check(self::url('http://packages.example/index.json')));
    }

    public function testAnUnresolvableHostFails(): void
    {
        self::assertSame(CheckTargetFailure::HostNotResolved, self::guard(resolve: [])->check(self::url('https://nowhere.example/')));
    }

    public function testAnAllowedPrivateHostMayResolvePrivatelyOverHttp(): void
    {
        $guard = self::guard(resolve: ['172.18.0.4'], allowed: ['update-repository']);

        self::assertSame(['172.18.0.4'], $guard->check(self::url('http://update-repository/index.json')));
    }

    public function testAnAllowedPrivateHostWithPortMatchesOnlyThatPort(): void
    {
        $guard = self::guard(resolve: ['127.0.0.1'], allowed: ['127.0.0.1:8099']);

        self::assertSame(['127.0.0.1'], $guard->check(self::url('http://127.0.0.1:8099/index.json')));
        self::assertSame(CheckTargetFailure::NotHttps, $guard->check(self::url('http://127.0.0.1:8080/index.json')));
    }

    public function testAnAllowedPrivateHostIsStillRefusedAsOwnOrigin(): void
    {
        self::assertSame(CheckTargetFailure::OwnOrigin, self::guard(resolve: ['127.0.0.1'], allowed: ['localhost:5173'], ownOrigins: ['http://localhost:5173'])->check(self::url('http://localhost:5173/api/health')));
    }

    public function testUrlsWithCredentialsOrOtherSchemesAreRefused(): void
    {
        foreach (['', 'https://user:secret@packages.example/', 'file:///etc/passwd', 'ftp://packages.example/', '/index.json', "https://packages.example/\nHost: evil"] as $url) {
            self::assertSame(ParseTargetUrlFailure::Invalid, TargetUrl::parse($url), $url);
        }
    }

    public function testRedirectTargetsResolveAgainstTheOrigin(): void
    {
        $url = self::url('http://update-repository:8080/index.json');

        self::assertSame('http://update-repository:8080/packages/a.zip', self::resolved($url, '/packages/a.zip')->url);
        self::assertSame('https://elsewhere.example', self::resolved($url, 'https://elsewhere.example/x')->origin());
        self::assertSame(ResolveTargetUrlFailure::Invalid, $url->resolve('ftp://elsewhere.example/x'));
        self::assertSame(ResolveTargetUrlFailure::Invalid, $url->resolve('//elsewhere.example/x'));
    }

    public function testTheLoopMarkerIdentifiesTheDataDirectory(): void
    {
        $marker = LoopMarker::forDataDirectory('/srv/kcms/data');

        self::assertTrue(LoopMarker::isOwn($marker, '/srv/kcms/data'));
        self::assertFalse(LoopMarker::isOwn($marker, '/srv/other/data'));
        self::assertFalse(LoopMarker::isOwn(null, '/srv/kcms/data'));
    }

    private static function url(string $url): TargetUrl
    {
        $target = TargetUrl::parse($url);
        self::assertInstanceOf(TargetUrl::class, $target);

        return $target;
    }

    private static function resolved(TargetUrl $url, string $location): TargetUrl
    {
        $target = $url->resolve($location);
        self::assertInstanceOf(TargetUrl::class, $target);

        return $target;
    }

    /**
     * @param list<string> $resolve
     * @param list<string> $allowed
     * @param list<string> $ownOrigins
     */
    private static function guard(array $resolve, array $allowed = [], array $ownOrigins = []): LoopbackGuard
    {
        return new LoopbackGuard(new TargetPolicy($ownOrigins, $allowed), static fn (string $host): array => $resolve);
    }
}
