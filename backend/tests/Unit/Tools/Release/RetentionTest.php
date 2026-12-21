<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\Release;

use Kcms\Tools\Release\PackageEntry;
use Kcms\Tools\Release\Retention;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class RetentionTest extends TestCase
{
    public function testKeepsTheNewestVersionsPlusTheNewestReleaseOfEveryLine(): void
    {
        $entries = self::entries('kcms-core', ['1.0.0', '1.0.1', '1.1.0', '1.1.1', '1.2.0', '1.2.1', '1.2.2']);

        self::assertSame(
            ['kcms-core 1.0.1', 'kcms-core 1.1.1', 'kcms-core 1.2.1', 'kcms-core 1.2.2'],
            self::names(Retention::select($entries, 2)),
        );
    }

    public function testDropsPrereleasesOutsideTheNewestVersions(): void
    {
        $entries = self::entries('kcms-core', ['0.1.0-alpha.1', '0.1.0-alpha.2', '0.1.0', '0.2.0-alpha.1', '0.2.0-beta.1']);

        self::assertSame(
            ['kcms-core 0.1.0', 'kcms-core 0.2.0-alpha.1', 'kcms-core 0.2.0-beta.1'],
            self::names(Retention::select($entries, 2)),
        );
    }

    public function testALineWithOnlyPrereleasesKeepsNoneOutsideTheNewestVersions(): void
    {
        $entries = self::entries('kcms-core', ['0.1.0-alpha.1', '0.1.0-alpha.2', '0.2.0-alpha.1']);

        self::assertSame(['kcms-core 0.2.0-alpha.1'], self::names(Retention::select($entries, 1)));
    }

    public function testBuildMetadataDoesNotMakeAVersionAPrerelease(): void
    {
        $entries = self::entries('kcms-core', ['1.0.0+build-1', '1.1.0']);

        self::assertSame(['kcms-core 1.0.0+build-1', 'kcms-core 1.1.0'], self::names(Retention::select($entries, 1)));
    }

    public function testSelectsEveryPackageIdOnItsOwn(): void
    {
        $entries = [
            ...self::entries('kcms-core', ['1.0.0', '1.0.1']),
            ...self::entries('example', ['2.0.0', '2.0.1', '2.0.2-rc.1']),
        ];

        self::assertSame(
            ['kcms-core 1.0.1', 'example 2.0.1', 'example 2.0.2-rc.1'],
            self::names(Retention::select($entries, 1)),
        );
    }

    public function testKeepsTheInputOrder(): void
    {
        $entries = self::entries('kcms-core', ['1.2.0', '1.0.0', '1.1.0']);

        self::assertSame(['kcms-core 1.2.0', 'kcms-core 1.0.0', 'kcms-core 1.1.0'], self::names(Retention::select($entries, 3)));
    }

    public function testKeepsEverythingWhenFewerVersionsExist(): void
    {
        $entries = self::entries('kcms-core', ['0.1.0-alpha.1', '0.1.0-alpha.2']);

        self::assertSame(['kcms-core 0.1.0-alpha.1', 'kcms-core 0.1.0-alpha.2'], self::names(Retention::select($entries, 10)));
    }

    public function testAcceptsNoEntries(): void
    {
        self::assertSame([], Retention::select([], 10));
    }

    public function testRejectsKeepingFewerThanOneRecentVersion(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('must be at least 1');

        Retention::select([], 0);
    }

    /**
     * @param list<string> $versions
     *
     * @return list<PackageEntry>
     */
    private static function entries(string $id, array $versions): array
    {
        return array_map(
            static fn (string $version): PackageEntry => new PackageEntry($id, 'core', $version, ['php' => '>=8.5'], "packages/{$id}/{$id}-{$version}.zip", 100, str_repeat('0', 64)),
            $versions,
        );
    }

    /**
     * @param list<PackageEntry> $entries
     *
     * @return list<string>
     */
    private static function names(array $entries): array
    {
        return array_map(static fn (PackageEntry $p): string => $p->id.' '.$p->version, $entries);
    }
}
