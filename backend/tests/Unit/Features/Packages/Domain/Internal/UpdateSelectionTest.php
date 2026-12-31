<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Internal\PhpRequirement;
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
            self::core('1.10.0'),
            self::core('0.9.0'),
            self::core('1.2.0'),
            self::core('1.9.0'),
        ]);

        $candidates = (new UpdateSelection())->candidates($index, [self::installedCore('1.2.0', self::OFFICIAL)], self::OFFICIAL, true);

        self::assertSame(['kcms-core 1.9.0', 'kcms-core 1.10.0'], self::describe($candidates));
    }

    public function testDowngradeIsNotSelected(): void
    {
        $index = self::index([self::core('1.0.0'), self::core('1.1.0')]);

        self::assertSame([], (new UpdateSelection())->candidates($index, [self::installedCore('1.2.0', self::OFFICIAL)], self::OFFICIAL, true));
    }

    public function testVersionWithOnlyOtherBuildMetadataIsNotSelected(): void
    {
        $index = self::index([self::core('1.0.0+rebuild')]);

        self::assertSame([], (new UpdateSelection())->candidates($index, [self::installedCore('1.0.0', self::OFFICIAL)], self::OFFICIAL, true));
    }

    public function testPackageBoundToAnotherSourceIsNotSelected(): void
    {
        $index = self::index([self::core('9.0.0')]);

        $candidates = (new UpdateSelection())->candidates($index, [self::installedCore('1.0.0', self::OFFICIAL)], self::THIRD_PARTY, true);

        self::assertSame([], $candidates);
    }

    public function testCoreIsSelectedOnlyFromTheOfficialSource(): void
    {
        $index = self::index([self::core('1.3.0')]);
        $installed = [new InstalledPackage('kcms-core', PackageType::Core, '1.2.0', self::THIRD_PARTY)];

        self::assertSame([], (new UpdateSelection())->candidates($index, $installed, self::THIRD_PARTY, false));
        self::assertSame(['kcms-core 1.3.0'], self::describe((new UpdateSelection())->candidates($index, $installed, self::THIRD_PARTY, true)));
    }

    public function testPackagesThatAreNotInstalledAreNotSelected(): void
    {
        $index = self::index([self::core('1.0.0', 'other')]);

        self::assertSame([], (new UpdateSelection())->candidates($index, [], self::OFFICIAL, true));
    }

    public function testStableInstallationIgnoresPrereleases(): void
    {
        $index = self::index([self::core('1.1.0-beta.1'), self::core('1.1.0')]);

        $candidates = (new UpdateSelection())->candidates($index, [self::installedCore('1.0.0', self::OFFICIAL)], self::OFFICIAL, true);

        self::assertSame(['kcms-core 1.1.0'], self::describe($candidates));
    }

    public function testPrereleaseInstallationReceivesNewerPrereleasesAndReleases(): void
    {
        $index = self::index([
            self::core('1.1.0-beta.1'),
            self::core('1.1.0-beta.2'),
            self::core('1.1.0'),
        ]);

        $candidates = (new UpdateSelection())->candidates($index, [self::installedCore('1.1.0-beta.1', self::OFFICIAL)], self::OFFICIAL, true);

        self::assertSame(['kcms-core 1.1.0-beta.2', 'kcms-core 1.1.0'], self::describe($candidates));
    }

    public function testInstalledVersionThatIsNotSemVerSelectsNothing(): void
    {
        $index = self::index([self::core('2.0.0')]);

        self::assertSame([], (new UpdateSelection())->candidates($index, [self::installedCore('unknown', self::OFFICIAL)], self::OFFICIAL, true));
    }

    public function testTheNewestVersionThatRunsOnThisPhpVersionIsSelected(): void
    {
        self::assertSame(['kcms-core 1.2.0'], self::newest([self::core('1.1.0'), self::core('1.2.0'), self::core('1.3.0', php: '>=8.6')]));
    }

    public function testTheNewestVersionIsSelectedIfNoneRunsOnThisPhpVersion(): void
    {
        self::assertSame(['kcms-core 1.3.0'], self::newest([self::core('1.2.0', php: '>=8.6'), self::core('1.3.0', php: '>=8.6')]));
    }

    public function testWithoutACandidateNothingIsSelected(): void
    {
        self::assertSame([], self::newest([]));
    }

    /**
     * The selection of an installation of version 1.0.0 with PHP 8.5.
     *
     * @param list<IndexEntry> $packages
     *
     * @return list<string>
     */
    private static function newest(array $packages): array
    {
        $selection = new UpdateSelection();
        $candidates = $selection->candidates(self::index($packages), [self::installedCore('1.0.0', self::OFFICIAL)], self::OFFICIAL, true);

        return self::describe($selection->newest($candidates, new PhpRequirement('8.5.3')));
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

    private static function installedCore(string $version, string $sourceId): InstalledPackage
    {
        return new InstalledPackage('kcms-core', PackageType::Core, $version, $sourceId);
    }

    private static function core(string $version, string $id = 'kcms-core', string $php = '>=8.5'): IndexEntry
    {
        return new IndexEntry($id, PackageType::Core, $version, ['php' => $php], ['0.1.0'], "packages/{$id}/{$id}-{$version}.zip", 1, str_repeat('0', 64));
    }
}
