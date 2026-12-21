<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\PluginDiscovery;

use Kcms\Core\PluginDiscovery\PublicApi\PluginLoader;
use Kcms\Core\PluginDiscovery\PublicApi\PluginManifest;
use Kcms\Core\PluginDiscovery\PublicApi\PluginRejected;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class PluginRequirementsTest extends TestCase
{
    #[DataProvider('contractConstraints')]
    public function testTheContractConstraintIsCheckedAgainstTheImplementedVersion(string $constraint, bool $met): void
    {
        if (!$met) {
            $this->expectExceptionObject(new PluginRejected(sprintf('The plugin "gallery" requires the plugin contract %s; this KCMS implements 0.1.0.', $constraint)));
        }

        self::loader()->checkRequirements(self::manifest(contract: $constraint));

        $this->addToAssertionCount(1);
    }

    /**
     * @return iterable<string, array{string, bool}>
     */
    public static function contractConstraints(): iterable
    {
        yield 'caret on the minor' => ['^0.1', true];

        yield 'caret on the patch' => ['^0.1.0', true];

        yield 'newer patch' => ['^0.1.1', false];

        yield 'next 0.x minor, which may break' => ['^0.2', false];

        yield 'next major' => ['^1.0', false];

        yield 'range' => ['>=0.1 <0.2', true];
    }

    public function testThePhpVersionIsChecked(): void
    {
        $this->expectExceptionObject(new PluginRejected('The plugin "gallery" requires PHP >=8.6; this server runs 8.5.1.'));

        self::loader()->checkRequirements(self::manifest(php: '>=8.6'));
    }

    public function testExtensionsAreChecked(): void
    {
        $this->expectExceptionObject(new PluginRejected('The plugin "gallery" requires the PHP extension imagick.'));

        self::loader()->checkRequirements(self::manifest(extensions: ['json', 'imagick']));
    }

    private static function loader(): PluginLoader
    {
        return new PluginLoader('0.1.0', '8.5.1', static fn (string $extension): bool => 'json' === $extension);
    }

    /**
     * @param list<string> $extensions
     */
    private static function manifest(string $contract = '^0.1', string $php = '>=8.5', array $extensions = []): PluginManifest
    {
        return new PluginManifest('/plugins/gallery', 'gallery', '1.0.0', 'Gallery', 'KCMS tests', $php, $contract, $extensions, 'KcmsPlugin\Gallery\\', 'KcmsPlugin\Gallery\GalleryPlugin', '/plugins/gallery/backend/src', null, null, null);
    }
}
