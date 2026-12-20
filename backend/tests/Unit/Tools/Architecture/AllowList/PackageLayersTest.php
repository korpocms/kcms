<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\Architecture\AllowList;

use Kcms\Tools\Architecture\AllowList\AllowList;
use Kcms\Tools\Architecture\AllowList\Graph;
use Kcms\Tools\Architecture\AllowList\ResolvedUnit;
use Kcms\Tools\Architecture\AllowList\UnitResolver;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The layers of a TypeScript package in the allow-list. The TypeScript
 * allow-list tests check the same behavior.
 *
 * @internal
 *
 * @coversNothing
 */
final class PackageLayersTest extends TestCase
{
    public function testAddsTheUsesOfEachLayerAsEdges(): void
    {
        self::assertSame([
            ['from' => 'app:composition', 'to' => 'package:ui.atoms'],
            ['from' => 'package:ui.atoms', 'to' => 'package:ui.tokens'],
        ], self::graph(['package:ui.atoms'])->expandedEdges());
    }

    #[DataProvider('rejectedSelectors')]
    public function testRejectsSelectorFromOutsideThePackage(string $selector, string $error): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage($error);

        self::graph([$selector])->expandedEdges();
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function rejectedSelectors(): iterable
    {
        yield 'the bare selector of a layered package' => ['package:ui', 'allows package "package:ui", which has layers; allow its exported layers instead: "package:ui.atoms"'];

        yield 'a layer that is not exported' => ['package:ui.tokens', 'allows layer "package:ui.tokens", which package "package:ui" does not export'];

        yield 'an unknown layer' => ['package:ui.organisms', 'allows unknown selector "package:ui.organisms"'];
    }

    public function testRejectsLayerThatUsesLayerOfNoPackage(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('Layer "package:ui.atoms" uses unknown layer "tokens"');

        self::allowList(['atoms' => ['path' => 'src/atoms', 'uses' => ['tokens']]], []);
    }

    public function testRejectsExportedFieldThatIsNoBoolean(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('"graphs.typescript.packages.package:ui.layers.atoms.exported" must be a boolean');

        self::allowList(['atoms' => ['path' => 'src/atoms', 'uses' => [], 'exported' => 'yes']], []);
    }

    public function testRejectsPackageLayersInThePhpGraph(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('only packages of the typescript graph can have layers');

        AllowList::fromData([
            'description' => 'Test',
            'version' => 1,
            'graphs' => ['php' => [
                'root' => 'src',
                'namespace' => 'Kcms',
                'units' => ['app:composition' => 'App/Composition'],
                'packages' => ['package:plugin-api' => [
                    'path' => 'packages/plugin-api-php',
                    'namespace' => 'Kcms\PluginApi',
                    'layers' => [],
                ]],
                'core' => [],
                'allow' => [],
            ]],
        ]);
    }

    public function testResolvesPackageFilesToTheirLayer(): void
    {
        $resolver = UnitResolver::forGraph(self::graph([]));

        self::assertEquals(new ResolvedUnit('package:ui.atoms', null, null), $resolver->resolvePackageFile('packages/ui/src/atoms/text/atom-text.tsx'));
        self::assertNull($resolver->resolvePackageFile('packages/ui/vite.config.ts'));
        self::assertNull($resolver->resolvePackageFile('frontend/src/main.tsx'));
    }

    /**
     * @param list<string> $allowed
     */
    private static function graph(array $allowed): Graph
    {
        return self::allowList([
            'tokens' => ['path' => 'src/tokens', 'uses' => []],
            'atoms' => ['path' => 'src/atoms', 'uses' => ['tokens'], 'exported' => true],
        ], $allowed)->graph('typescript');
    }

    /**
     * @param array<string, array<string, mixed>> $layers
     * @param list<string>                        $allowed
     */
    private static function allowList(array $layers, array $allowed): AllowList
    {
        return AllowList::fromData([
            'description' => 'Test',
            'version' => 1,
            'graphs' => ['typescript' => [
                'root' => 'src',
                'units' => ['app:composition' => 'app/composition'],
                'packages' => ['package:ui' => ['path' => 'packages/ui', 'module' => '@kcms/ui', 'layers' => $layers]],
                'core' => [],
                'allow' => ['app:composition' => $allowed],
            ]],
        ]);
    }
}
