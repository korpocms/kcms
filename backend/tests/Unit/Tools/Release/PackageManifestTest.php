<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\Release;

use Kcms\Tools\Release\PackageManifest;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class PackageManifestTest extends TestCase
{
    private string $directory;

    protected function setUp(): void
    {
        $this->directory = sys_get_temp_dir().'/kcms-manifest-'.bin2hex(random_bytes(6));
        mkdir($this->directory);
    }

    protected function tearDown(): void
    {
        foreach (glob($this->directory.'/*') ?: [] as $file) {
            unlink($file);
        }
        rmdir($this->directory);
    }

    public function testFromComposerJsonReadsThePhpRequirement(): void
    {
        $path = $this->directory.'/composer.json';
        file_put_contents($path, '{"require": {"php": ">=8.5", "ext-pdo": "*"}}');

        $manifest = PackageManifest::fromComposerJson($path, 'kcms-core', 'core', '1.2.0');

        self::assertSame(['php' => '>=8.5'], $manifest->requires);
        self::assertSame('kcms-core', $manifest->id);
        self::assertSame('core', $manifest->type);
        self::assertSame('1.2.0', $manifest->version);
    }

    public function testFromComposerJsonWithoutPhpRequirementHasNoRequirements(): void
    {
        $path = $this->directory.'/composer.json';
        file_put_contents($path, '{"name": "example/plugin"}');

        self::assertSame([], PackageManifest::fromComposerJson($path, 'example', 'plugin', '1.0.0')->requires);
    }

    public function testToJsonMatchesTheDocumentedFormat(): void
    {
        $manifest = new PackageManifest('kcms-core', 'core', '1.2.0', ['php' => '>=8.5']);

        self::assertSame(
            <<<'JSON'
                {
                    "format": 1,
                    "id": "kcms-core",
                    "type": "core",
                    "version": "1.2.0",
                    "requires": {
                        "php": ">=8.5"
                    }
                }

                JSON,
            $manifest->toJson(),
        );
    }

    public function testToJsonEncodesEmptyRequirementsAsObject(): void
    {
        $json = new PackageManifest('example', 'plugin', '1.0.0', [])->toJson();

        self::assertStringContainsString('"requires": {}', $json);
    }

    public function testJsonRoundTrip(): void
    {
        $manifest = new PackageManifest('kcms-core', 'core', '0.0.0-dev.20261219T120000Z', ['php' => '>=8.5']);

        $data = json_decode($manifest->toJson(), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($data);

        self::assertEquals($manifest, PackageManifest::fromArray($data));
    }

    public function testFromArrayIgnoresFieldsAddedByPackageTypes(): void
    {
        $manifest = PackageManifest::fromArray([
            'format' => 1,
            'id' => 'example',
            'type' => 'plugin',
            'version' => '1.0.0',
            'requires' => [],
            'plugin' => ['name' => 'Example'],
        ]);

        self::assertSame('example', $manifest->id);
    }

    public function testFromArchiveReadsTheManifestAtTheRoot(): void
    {
        $manifest = new PackageManifest('kcms-core', 'core', '1.2.0', ['php' => '>=8.5']);
        $zip = $this->zip([
            'kcms-package.json' => $manifest->toJson(),
            'backend/src/Example.php' => '<?php',
            'public/index.php' => '<?php',
        ]);

        self::assertEquals($manifest, PackageManifest::fromArchive($zip));
    }

    public function testFromArchiveRejectsAnArchiveWithoutManifest(): void
    {
        $zip = $this->zip(['package/kcms-package.json' => '{}', 'public/index.php' => '<?php']);

        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('has no kcms-package.json at its root');

        PackageManifest::fromArchive($zip);
    }

    public function testFromArchiveRejectsAnUnknownFormat(): void
    {
        $zip = $this->zip([
            'kcms-package.json' => '{"format": 2, "id": "kcms-core", "type": "core", "version": "1.2.0", "requires": {}}',
        ]);

        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('Manifest format must be 1');

        PackageManifest::fromArchive($zip);
    }

    public function testFromArchiveRejectsAFileThatIsNoZip(): void
    {
        $path = $this->directory.'/not-a.zip';
        file_put_contents($path, 'plain text');

        $this->expectException(\InvalidArgumentException::class);

        PackageManifest::fromArchive($path);
    }

    #[DataProvider('invalidIdentities')]
    public function testRejectsInvalidIdentity(string $id, string $type, string $version): void
    {
        $this->expectException(\InvalidArgumentException::class);

        new PackageManifest($id, $type, $version, []);
    }

    /**
     * @return iterable<string, array{string, string, string}>
     */
    public static function invalidIdentities(): iterable
    {
        yield 'uppercase id' => ['KCMS-core', 'core', '1.0.0'];

        yield 'double hyphen' => ['kcms--core', 'core', '1.0.0'];

        yield 'trailing hyphen' => ['kcms-', 'core', '1.0.0'];

        yield 'empty id' => ['', 'core', '1.0.0'];

        yield 'unknown type' => ['kcms-core', 'theme', '1.0.0'];

        yield 'two-part version' => ['kcms-core', 'core', '1.0'];

        yield 'leading zero' => ['kcms-core', 'core', '01.0.0'];

        yield 'leading v' => ['kcms-core', 'core', 'v1.0.0'];

        yield 'trailing newline' => ['kcms-core', 'core', "1.0.0\n"];
    }

    public function testCoreProvidesContractsInJson(): void
    {
        $manifest = new PackageManifest('kcms-core', 'core', '1.2.0', ['php' => '>=8.5'], ['0.1.0', '1.2.0']);

        $data = json_decode($manifest->toJson(), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($data);

        self::assertSame(['contracts' => ['0.1.0', '1.2.0']], $data['provides']);
        self::assertEquals($manifest, PackageManifest::fromArray($data));
    }

    public function testPluginRequiresAContractLikeAnyOtherRequirement(): void
    {
        $manifest = PackageManifest::fromArray(['format' => 1, 'id' => 'example', 'type' => 'plugin', 'version' => '1.0.0', 'requires' => ['contract' => '^0.1']]);

        self::assertSame(['contract' => '^0.1'], $manifest->requires);
    }

    /**
     * @param array<mixed> $provides
     */
    #[DataProvider('invalidProvides')]
    public function testFromArrayRejectsInvalidProvides(string $type, array $provides, string $message): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage($message);

        PackageManifest::fromArray(['format' => 1, 'id' => 'a', 'type' => $type, 'version' => '1.0.0', 'requires' => [], 'provides' => $provides]);
    }

    /**
     * @return iterable<string, array{string, array<mixed>, string}>
     */
    public static function invalidProvides(): iterable
    {
        yield 'plugin providing contracts' => ['plugin', ['contracts' => ['1.0.0']], 'Only core packages'];

        yield 'unknown key' => ['core', ['contracts' => [], 'apis' => []], 'only a "contracts" list'];

        yield 'not a list' => ['core', ['contracts' => ['a' => '1.0.0']], 'only a "contracts" list'];

        yield 'not a version' => ['core', ['contracts' => ['1.2']], 'SemVer'];

        yield 'repeated version' => ['core', ['contracts' => ['1.2.0', '1.2.0']], 'must not repeat'];
    }

    public function testFromArrayRejectsNonStringRequirements(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        PackageManifest::fromArray(['format' => 1, 'id' => 'a', 'type' => 'core', 'version' => '1.0.0', 'requires' => ['php' => 8]]);
    }

    /**
     * @param array<string, string> $files
     */
    private function zip(array $files): string
    {
        $path = $this->directory.'/package.zip';
        $zip = new \ZipArchive();
        self::assertTrue($zip->open($path, \ZipArchive::CREATE | \ZipArchive::OVERWRITE));
        foreach ($files as $name => $contents) {
            $zip->addFromString($name, $contents);
        }
        $zip->close();

        return $path;
    }
}
