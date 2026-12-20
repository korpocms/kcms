<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Internal\UpdateSelection;
use Kcms\Features\Packages\Domain\Model\IndexEntry;
use Kcms\Features\Packages\Domain\Model\InstalledPackage;
use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Model\SourceTrust;
use Kcms\Features\Packages\Domain\Model\UpdateCandidate;
use Kcms\Features\Packages\Domain\Model\VerifiedIndex;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class UpdateSelectionTest extends TestCase
{
    private const string OFFICIAL = 'official';

    private const string THIRD_PARTY = 'third-party';

    public function testSelectsOnlyStrictlyNewerVersionsInPrecedenceOrder(): void
    {
        $index = self::index([
            self::plugin('example', '1.10.0'),
            self::plugin('example', '0.9.0'),
            self::plugin('example', '1.2.0'),
            self::plugin('example', '1.9.0'),
        ]);

        $candidates = (new UpdateSelection())->candidates($index, [self::installedPlugin('example', '1.2.0', self::THIRD_PARTY)], self::THIRD_PARTY, false);

        self::assertSame(['example 1.9.0', 'example 1.10.0'], self::describe($candidates));
    }

    public function testDowngradeIsNotSelected(): void
    {
        $index = self::index([self::plugin('example', '1.0.0'), self::core('1.1.0')]);
        $installed = [
            self::installedPlugin('example', '1.1.0', self::OFFICIAL),
            new InstalledPackage('kcms-core', PackageType::Core, '1.2.0', self::OFFICIAL),
        ];

        self::assertSame([], (new UpdateSelection())->candidates($index, $installed, self::OFFICIAL, true));
    }

    public function testVersionWithOnlyOtherBuildMetadataIsNotSelected(): void
    {
        $index = self::index([self::plugin('example', '1.0.0+rebuild')]);

        self::assertSame([], (new UpdateSelection())->candidates($index, [self::installedPlugin('example', '1.0.0', self::OFFICIAL)], self::OFFICIAL, true));
    }

    public function testPluginBoundToAnotherSourceIsNotSelected(): void
    {
        $index = self::index([self::plugin('example', '9.0.0')]);

        $candidates = (new UpdateSelection())->candidates($index, [self::installedPlugin('example', '1.0.0', self::OFFICIAL)], self::THIRD_PARTY, false);

        self::assertSame([], $candidates);
    }

    public function testCoreIsSelectedOnlyFromTheOfficialSource(): void
    {
        $index = self::index([self::core('1.3.0')]);
        $installed = [new InstalledPackage('kcms-core', PackageType::Core, '1.2.0', self::THIRD_PARTY)];

        self::assertSame([], (new UpdateSelection())->candidates($index, $installed, self::THIRD_PARTY, false));
        self::assertSame(['kcms-core 1.3.0'], self::describe((new UpdateSelection())->candidates($index, $installed, self::THIRD_PARTY, true)));
    }

    public function testEntryOfAnotherTypeWithTheSameIdIsNotSelected(): void
    {
        $index = self::index([self::core('2.0.0', 'example')]);

        self::assertSame([], (new UpdateSelection())->candidates($index, [self::installedPlugin('example', '1.0.0', self::OFFICIAL)], self::OFFICIAL, true));
    }

    public function testPackagesThatAreNotInstalledAreNotSelected(): void
    {
        $index = self::index([self::plugin('other', '1.0.0')]);

        self::assertSame([], (new UpdateSelection())->candidates($index, [], self::OFFICIAL, true));
    }

    public function testStableInstallationIgnoresPrereleases(): void
    {
        $index = self::index([self::plugin('example', '1.1.0-beta.1'), self::plugin('example', '1.1.0')]);

        $candidates = (new UpdateSelection())->candidates($index, [self::installedPlugin('example', '1.0.0', self::OFFICIAL)], self::OFFICIAL, true);

        self::assertSame(['example 1.1.0'], self::describe($candidates));
    }

    public function testPrereleaseInstallationReceivesNewerPrereleasesAndReleases(): void
    {
        $index = self::index([
            self::plugin('example', '1.1.0-beta.1'),
            self::plugin('example', '1.1.0-beta.2'),
            self::plugin('example', '1.1.0'),
        ]);

        $candidates = (new UpdateSelection())->candidates($index, [self::installedPlugin('example', '1.1.0-beta.1', self::OFFICIAL)], self::OFFICIAL, true);

        self::assertSame(['example 1.1.0-beta.2', 'example 1.1.0'], self::describe($candidates));
    }

    public function testInstalledVersionThatIsNotSemVerSelectsNothing(): void
    {
        $index = self::index([self::plugin('example', '2.0.0')]);

        self::assertSame([], (new UpdateSelection())->candidates($index, [self::installedPlugin('example', 'unknown', self::OFFICIAL)], self::OFFICIAL, true));
    }

    /**
     * @param list<UpdateCandidate> $candidates
     *
     * @return list<string>
     */
    private static function describe(array $candidates): array
    {
        return array_map(static fn (UpdateCandidate $c): string => $c->entry->id.' '.$c->entry->version, $candidates);
    }

    /**
     * @param list<IndexEntry> $packages
     */
    private static function index(array $packages): VerifiedIndex
    {
        return new VerifiedIndex('repository', 1, 1, null, $packages, new SourceTrust('', 1, 1));
    }

    private static function installedPlugin(string $id, string $version, string $sourceId): InstalledPackage
    {
        return new InstalledPackage($id, PackageType::Plugin, $version, $sourceId);
    }

    private static function plugin(string $id, string $version): IndexEntry
    {
        return new IndexEntry($id, PackageType::Plugin, $version, ['contract' => '^0.1'], [], "packages/{$id}/{$id}-{$version}.zip", 1, str_repeat('0', 64));
    }

    private static function core(string $version, string $id = 'kcms-core'): IndexEntry
    {
        return new IndexEntry($id, PackageType::Core, $version, ['php' => '>=8.5'], ['0.1.0'], "packages/{$id}/{$id}-{$version}.zip", 1, str_repeat('0', 64));
    }
}
