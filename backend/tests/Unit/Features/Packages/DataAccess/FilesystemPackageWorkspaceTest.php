<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\DataAccess;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Packages\DataAccess\FilesystemPackageWorkspace;
use Kcms\Features\Packages\Domain\Internal\ErrorText;
use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Ports\ArchiveEntryDefect;
use Kcms\Features\Packages\Domain\Ports\ArchiveEntryRejected;
use Kcms\Features\Packages\Domain\Ports\CompileErrorsFailure;
use Kcms\Features\Packages\Domain\Ports\DigestFailure;
use Kcms\Features\Packages\Domain\Ports\PlaceReleaseFailure;
use Kcms\Features\Packages\Domain\Ports\PlaceReleaseProblem;
use Kcms\Features\Packages\Domain\Ports\ReadManifestFailure;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Extraction safety of package archives (ADR 014, ADR 017).
 *
 * @internal
 *
 * @coversNothing
 */
final class FilesystemPackageWorkspaceTest extends TestCase
{
    private const string MANIFEST = '{"format": 1, "id": "kcms-core", "type": "core", "version": "0.1.1", "requires": {"php": ">=8.5"}}';

    private TemporaryDirectory $directory;

    private FilesystemPackageWorkspace $workspace;

    protected function setUp(): void
    {
        $this->directory = new TemporaryDirectory();
        mkdir($this->directory->path.'/kcms/data', 0o777, true);
        mkdir($this->directory->path.'/kcms/releases/0.1.0/backend', 0o777, true);
        $this->workspace = new FilesystemPackageWorkspace(ConfigurationFixtures::paths($this->directory->path.'/kcms/releases/0.1.0', $this->directory->path.'/kcms/data', '0.1.0'));
    }

    protected function tearDown(): void
    {
        $this->directory->remove();
    }

    public function testAFlatCorePackageIsExtracted(): void
    {
        $archive = $this->archive([
            'kcms-package.json' => self::MANIFEST,
            'backend/' => null,
            'backend/src/Example.php' => '<?php echo 1;',
            'public/index.php' => '<?php',
        ]);
        $stage = $this->directory->path.'/stage';

        self::assertNull($this->workspace->extract($archive, $stage, PackageType::Core));

        self::assertSame('<?php echo 1;', file_get_contents($stage.'/backend/src/Example.php'));
        $manifest = $this->workspace->manifest($stage);
        self::assertIsArray($manifest);
        self::assertSame('kcms-core', $manifest['id']);
        self::assertSame([], $this->workspace->compileErrors($stage));
    }

    /**
     * @param array<string, ?string> $entries
     */
    #[DataProvider('unsafeArchives')]
    public function testUnsafeArchivesAreRejectedBeforeAnythingIsWritten(array $entries, string $reason): void
    {
        $archive = $this->archive($entries);

        $failure = $this->workspace->extract($archive, $this->directory->path.'/stage', PackageType::Core);

        self::assertNotNull($failure, 'The archive was extracted.');
        self::assertStringContainsString($reason, ErrorText::ofExtract($failure));
        self::assertFileDoesNotExist($this->directory->path.'/escape.php');
        self::assertSame([], glob($this->directory->path.'/stage/*') ?: []);
    }

    /**
     * @return iterable<string, array{array<string, ?string>, string}>
     */
    public static function unsafeArchives(): iterable
    {
        yield 'zip slip' => [['kcms-package.json' => self::MANIFEST, 'backend/../../escape.php' => 'x'], 'unsafe path'];

        yield 'absolute path' => [['kcms-package.json' => self::MANIFEST, '/etc/cron.d/kcms' => 'x'], 'unsafe path'];

        yield 'backslash path' => [['kcms-package.json' => self::MANIFEST, 'backend\..\escape.php' => 'x'], 'unsafe path'];

        yield 'drive letter' => [['kcms-package.json' => self::MANIFEST, 'C:/escape.php' => 'x'], 'unsafe path'];

        yield 'dot segment' => [['kcms-package.json' => self::MANIFEST, 'backend/./x.php' => 'x'], 'unsafe path'];

        yield 'top-level folder' => [['kcms-core-0.1.1/kcms-package.json' => self::MANIFEST, 'kcms-core-0.1.1/backend/x.php' => 'x'], 'outside the role directories'];

        yield 'file outside the role directories' => [['kcms-package.json' => self::MANIFEST, 'config/database.php' => 'x'], 'outside the role directories'];

        yield 'role directory name as a file' => [['kcms-package.json' => self::MANIFEST, 'backend' => 'x'], 'outside the role directories'];

        yield 'frontend directory in a core package' => [['kcms-package.json' => self::MANIFEST, 'frontend/index.js' => 'x'], 'outside the role directories'];

        yield 'no manifest' => [['backend/x.php' => 'x'], 'no kcms-package.json'];
    }

    public function testSymbolicLinksAreRejected(): void
    {
        $archive = $this->archive(['kcms-package.json' => self::MANIFEST, 'backend/link' => '/etc/passwd']);
        $zip = new \ZipArchive();
        $zip->open($archive);
        $zip->setExternalAttributesName('backend/link', \ZipArchive::OPSYS_UNIX, 0o120777 << 16);
        $zip->close();

        self::assertEquals(
            new ArchiveEntryRejected(ArchiveEntryDefect::SymbolicLink, 1, 'backend/link'),
            $this->workspace->extract($archive, $this->directory->path.'/stage', PackageType::Core),
        );
    }

    public function testCompileErrorsAreReportedPerFile(): void
    {
        mkdir($this->directory->path.'/stage/backend', 0o777, true);
        file_put_contents($this->directory->path.'/stage/backend/good.php', '<?php echo "ok";');
        file_put_contents($this->directory->path.'/stage/backend/broken.php', '<?php function (');

        $errors = $this->workspace->compileErrors($this->directory->path.'/stage');

        self::assertIsArray($errors);
        self::assertCount(1, $errors);
        self::assertStringStartsWith('backend/broken.php', $errors[0]);
    }

    public function testDeclarationsTheRunningCodeAlreadyLoadedPass(): void
    {
        $code = '<?php namespace Kcms\Tests\LoadedDeclaration; function resolve(): int { return 1; }';
        file_put_contents($this->directory->path.'/loaded.php', $code);

        require_once $this->directory->path.'/loaded.php';
        mkdir($this->directory->path.'/stage/backend', 0o777, true);
        file_put_contents($this->directory->path.'/stage/backend/loaded.php', $code);

        self::assertSame([], $this->workspace->compileErrors($this->directory->path.'/stage'));
    }

    public function testShebangLinesPass(): void
    {
        mkdir($this->directory->path.'/stage/backend/bin', 0o777, true);
        file_put_contents($this->directory->path.'/stage/backend/bin/console.php', "#!/usr/bin/env php\n<?php\nnamespace Kcms\\Tests\\Shebang;\necho 1;\n");

        self::assertSame([], $this->workspace->compileErrors($this->directory->path.'/stage'));
    }

    public function testAReleaseIsPlacedNextToTheActiveOneButNeverOverIt(): void
    {
        mkdir($this->directory->path.'/stage/backend', 0o777, true);

        $placed = $this->workspace->placeRelease($this->directory->path.'/stage', '0.1.1', $this->directory->path.'/kcms/releases/0.1.0');

        self::assertSame($this->directory->path.'/kcms/releases/0.1.1', $placed);
        self::assertDirectoryExists($placed.'/backend');

        mkdir($this->directory->path.'/stage2', 0o777, true);
        self::assertEquals(
            new PlaceReleaseFailure(PlaceReleaseProblem::ActiveVersion, $this->directory->path.'/kcms/releases/0.1.0'),
            $this->workspace->placeRelease($this->directory->path.'/stage2', '0.1.0', $this->directory->path.'/kcms/releases/0.1.0'),
        );
    }

    public function testOnlyInstalledCodeOtherThanTheActiveReleaseIsRemoved(): void
    {
        mkdir($this->directory->path.'/kcms/releases/0.0.9', 0o777, true);
        mkdir($this->directory->path.'/elsewhere', 0o777, true);

        self::assertNull($this->workspace->removeInstalled($this->directory->path.'/kcms/releases/0.0.9'));
        self::assertNull($this->workspace->removeInstalled($this->directory->path.'/kcms/releases/0.1.0'));
        self::assertNull($this->workspace->removeInstalled($this->directory->path.'/elsewhere'));

        self::assertDirectoryDoesNotExist($this->directory->path.'/kcms/releases/0.0.9');
        self::assertDirectoryExists($this->directory->path.'/kcms/releases/0.1.0');
        self::assertDirectoryExists($this->directory->path.'/elsewhere');
    }

    public function testAMissingArchiveIsNoZip(): void
    {
        $failure = $this->workspace->extract($this->directory->path.'/missing.zip', $this->directory->path.'/stage', PackageType::Core);

        self::assertNotNull($failure);
        self::assertSame('The archive is not a valid ZIP file.', ErrorText::ofExtract($failure));
    }

    #[DataProvider('invalidManifests')]
    public function testAnInvalidManifestIsReported(?string $json, ReadManifestFailure $failure): void
    {
        mkdir($this->directory->path.'/stage', 0o777, true);
        if (null !== $json) {
            file_put_contents($this->directory->path.'/stage/kcms-package.json', $json);
        }

        self::assertSame($failure, $this->workspace->manifest($this->directory->path.'/stage'));
    }

    /**
     * @return iterable<string, array{?string, ReadManifestFailure}>
     */
    public static function invalidManifests(): iterable
    {
        yield 'missing' => [null, ReadManifestFailure::Unreadable];

        yield 'no JSON' => ['{"format": 1', ReadManifestFailure::NotJson];

        yield 'no object' => ['"core"', ReadManifestFailure::NotObject];
    }

    public function testAMissingFileHasNoDigest(): void
    {
        self::assertSame(DigestFailure::FileUnreadable, $this->workspace->digest($this->directory->path.'/missing.zip'));
    }

    public function testAMissingDirectoryHasNoCompileErrorsToList(): void
    {
        self::assertSame(CompileErrorsFailure::FilesUnreadable, $this->workspace->compileErrors($this->directory->path.'/missing'));
    }

    public function testAnInvalidDirectoryNameIsABug(): void
    {
        $this->expectException(Unrecoverable::class);

        (void) $this->workspace->workDirectory('../escape');
    }

    /**
     * @param array<string, ?string> $entries name => contents, null for a directory entry
     */
    private function archive(array $entries): string
    {
        $path = $this->directory->path.'/package-'.bin2hex(random_bytes(4)).'.zip';
        $zip = new \ZipArchive();
        $zip->open($path, \ZipArchive::CREATE);
        foreach ($entries as $name => $contents) {
            null === $contents ? $zip->addEmptyDir($name) : $zip->addFromString($name, $contents);
        }
        $zip->close();

        return $path;
    }
}
