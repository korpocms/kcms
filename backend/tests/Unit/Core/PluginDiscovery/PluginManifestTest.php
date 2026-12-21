<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\PluginDiscovery;

use Kcms\Core\PluginDiscovery\PublicApi\PluginManifest;
use Kcms\Core\PluginDiscovery\PublicApi\PluginRejected;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class PluginManifestTest extends TestCase
{
    private TemporaryDirectory $plugin;

    protected function setUp(): void
    {
        $this->plugin = new TemporaryDirectory();
        mkdir($this->plugin->path.'/backend/src', 0o777, true);
        mkdir($this->plugin->path.'/backend/migrations', 0o777, true);
        mkdir($this->plugin->path.'/outside', 0o777, true);
    }

    protected function tearDown(): void
    {
        $this->plugin->remove();
    }

    public function testAValidManifestIsResolvedInsideThePluginDirectory(): void
    {
        $manifest = $this->parse(self::manifest());
        $root = (string) realpath($this->plugin->path);

        self::assertSame('member-gallery', $manifest->id);
        self::assertSame('1.2.0-beta.1', $manifest->version);
        self::assertSame('Member gallery', $manifest->name);
        self::assertSame('^0.1', $manifest->contractConstraint);
        self::assertSame(['json'], $manifest->extensions);
        self::assertSame('KcmsPlugin\MemberGallery\\', $manifest->namespace);
        self::assertSame('KcmsPlugin\MemberGallery\GalleryPlugin', $manifest->entryClass);
        self::assertSame($root.'/backend/src', $manifest->autoloadDirectory);
        self::assertSame($root.'/backend/migrations', $manifest->migrationsDirectory);
        self::assertSame('KcmsPlugin\MemberGallery\Migrations', $manifest->migrationsNamespace);
        self::assertSame('index.js', $manifest->frontendEntry);
    }

    public function testOptionalPartsMayBeLeftOut(): void
    {
        $parsed = $this->parse([
            'format' => 1,
            'id' => 'gallery',
            'type' => 'plugin',
            'version' => '1.0.0',
            'name' => 'Gallery',
            'publisher' => 'KCMS tests',
            'requires' => ['php' => '>=8.5', 'contract' => '^0.1'],
            'backend' => ['entry' => 'KcmsPlugin\Gallery\GalleryPlugin', 'autoload' => 'backend/src'],
        ]);

        self::assertNull($parsed->migrationsDirectory);
        self::assertNull($parsed->migrationsNamespace);
        self::assertNull($parsed->frontendEntry);
        self::assertSame([], $parsed->extensions);
    }

    public function testAHigherFormatNeedsANewerKcms(): void
    {
        $this->expectExceptionObject(new PluginRejected('The plugin manifest has format 2, which needs a newer KCMS. This KCMS reads format 1.'));

        $this->parse(self::changed(['format'], 2));
    }

    /**
     * @param array<mixed> $manifest
     */
    #[DataProvider('invalidManifests')]
    public function testInvalidManifestsAreRejected(array $manifest, string $message): void
    {
        $this->expectException(PluginRejected::class);
        $this->expectExceptionMessage($message);

        $this->parse($manifest);
    }

    /**
     * @return iterable<string, array{array<mixed>, string}>
     */
    public static function invalidManifests(): iterable
    {
        yield 'unknown field' => [self::changed(['capabilities'], []), 'Unknown field "capabilities" in the manifest.'];

        yield 'unknown nested field' => [self::changed(['backend', 'hooks'], 'x'), 'Unknown field "hooks" in "backend".'];

        yield 'dependencies' => [self::changed(['dependencies'], ['other' => '^1.0']), 'Plugins cannot depend on other plugins'];

        yield 'plugin requirement' => [self::changed(['requires', 'plugins'], ['other' => '^1.0']), 'Plugins cannot depend on other plugins'];

        yield 'no format' => [self::changed(['format'], null), 'no valid "format"'];

        yield 'core package' => [self::changed(['type'], 'core'), '"type" must be "plugin"'];

        yield 'upper case ID' => [self::changed(['id'], 'Gallery'), 'The plugin ID must be'];

        yield 'double hyphen' => [self::changed(['id'], 'member--gallery'), 'The plugin ID must be'];

        yield 'long ID' => [self::changed(['id'], str_repeat('a', 33)), 'The plugin ID must be'];

        yield 'no SemVer' => [self::changed(['version'], '1.2'), 'no SemVer 2.0 version'];

        yield 'no contract' => [self::changed(['requires', 'contract'], null), 'needs the text field "contract"'];

        yield 'invalid constraint' => [self::changed(['requires', 'contract'], 'latest'), '"requires.contract" is no valid version constraint'];

        yield 'entry outside the namespace' => [self::changed(['backend', 'entry'], 'Kcms\App\Composition\Kernel'), 'must name a class or namespace in the plugin namespace KcmsPlugin\MemberGallery'];

        yield 'entry of another plugin' => [self::changed(['backend', 'entry'], 'KcmsPlugin\Other\GalleryPlugin'), 'in the plugin namespace'];

        yield 'migrations of another namespace' => [self::changed(['backend', 'migrations', 'namespace'], 'Kcms\Migrations\Core'), 'in the plugin namespace'];

        yield 'parent directory' => [self::changed(['backend', 'autoload'], 'backend/../../etc'), 'must be a relative path inside the backend directory'];

        yield 'absolute path' => [self::changed(['backend', 'autoload'], '/etc'), 'must be a relative path inside the backend directory'];

        yield 'backslash' => [self::changed(['backend', 'autoload'], 'backend\src'), 'must be a relative path inside the backend directory'];

        yield 'outside the role directory' => [self::changed(['backend', 'autoload'], 'outside'), 'must be a relative path inside the backend directory'];

        yield 'missing directory' => [self::changed(['backend', 'autoload'], 'backend/lib'), 'does not name a directory inside the plugin'];

        yield 'frontend entry outside' => [self::changed(['frontend', 'entry'], '../index.js'), '"frontend.entry" must be a relative path'];

        yield 'multi-line name' => [self::changed(['name'], "Gallery\nEvil"), '"name" must be one line'];
    }

    public function testALinkCannotLeaveThePluginDirectory(): void
    {
        $outside = new TemporaryDirectory();
        mkdir($outside->path);
        symlink($outside->path, $this->plugin->path.'/backend/linked');

        try {
            $this->expectExceptionObject(new PluginRejected('"backend.autoload" does not name a directory inside the plugin.'));
            $this->parse(self::changed(['backend', 'autoload'], 'backend/linked'));
        } finally {
            unlink($this->plugin->path.'/backend/linked');
            $outside->remove();
        }
    }

    public function testInvalidJsonIsRejected(): void
    {
        $this->expectExceptionObject(new PluginRejected('The plugin manifest is not valid JSON.'));

        PluginManifest::fromJson('{"format": 1,', $this->plugin->path);
    }

    public function testAMissingManifestIsRejected(): void
    {
        $this->expectExceptionObject(new PluginRejected('The plugin directory has no kcms-package.json.'));

        PluginManifest::fromDirectory($this->plugin->path, 'kcms-package.json');
    }

    public function testTheNamePartOfAnIdIsStudlyCase(): void
    {
        self::assertSame('Example', PluginManifest::studly('example'));
        self::assertSame('MemberGallery2', PluginManifest::studly('member-gallery2'));
    }

    /**
     * @return array<string, mixed>
     */
    private static function manifest(): array
    {
        return [
            'format' => 1,
            'id' => 'member-gallery',
            'type' => 'plugin',
            'version' => '1.2.0-beta.1',
            'name' => 'Member gallery',
            'publisher' => 'KCMS tests',
            'requires' => ['php' => '>=8.5', 'contract' => '^0.1', 'extensions' => ['json']],
            'backend' => [
                'entry' => 'KcmsPlugin\MemberGallery\GalleryPlugin',
                'autoload' => 'backend/src',
                'migrations' => ['directory' => 'backend/migrations', 'namespace' => 'KcmsPlugin\MemberGallery\Migrations'],
            ],
            'frontend' => ['entry' => 'index.js'],
        ];
    }

    /**
     * The valid manifest with one field set, or removed for null.
     *
     * @param non-empty-list<string> $path the keys from the top level down
     *
     * @return array<mixed>
     */
    private static function changed(array $path, mixed $value): array
    {
        $manifest = self::manifest();
        $field = array_pop($path);
        $object = &$manifest;
        foreach ($path as $key) {
            self::assertIsArray($object[$key]);
            $object = &$object[$key];
        }
        if (null === $value) {
            unset($object[$field]);
        } else {
            $object[$field] = $value;
        }

        return $manifest;
    }

    /**
     * @param array<mixed> $manifest
     */
    private function parse(array $manifest): PluginManifest
    {
        file_put_contents($this->plugin->path.'/kcms-package.json', json_encode($manifest, JSON_THROW_ON_ERROR));

        return PluginManifest::fromDirectory($this->plugin->path, 'kcms-package.json');
    }
}
