<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture;

use Kcms\Tools\Architecture\AllowList\AllowList;
use Kcms\Tools\Architecture\AllowList\ResolvedUnit;
use Kcms\Tools\Architecture\AllowList\UnitResolver;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Checks the unit resolver against the shared resolution vectors that the
 * TypeScript resolver uses as well.
 *
 * @internal
 *
 * @coversNothing
 */
final class ResolutionCasesTest extends TestCase
{
    #[DataProvider('cases')]
    public function testResolvesPathToExpectedUnit(string $runtime, string $path, bool $fromRepository, ?ResolvedUnit $expected): void
    {
        $graph = AllowList::fromFile(self::repositoryPath('docs/architecture/dependencies.json'))->graph($runtime);
        $resolver = UnitResolver::forGraph($graph);

        self::assertEquals($expected, $fromRepository ? $resolver->resolvePackageFile($path) : $resolver->resolve($path));
    }

    /**
     * @return iterable<string, array{string, string, bool, ?ResolvedUnit}>
     */
    public static function cases(): iterable
    {
        $data = json_decode((string) file_get_contents(self::repositoryPath('tools/architecture/resolution-cases.json')), true, 512, JSON_THROW_ON_ERROR);
        if (!is_array($data)) {
            throw new \UnexpectedValueException('Resolution cases must be an object.');
        }

        foreach (AllowList::RUNTIMES as $runtime) {
            $cases = $data[$runtime] ?? null;
            if (!is_array($cases) || [] === $cases) {
                throw new \UnexpectedValueException(sprintf('Resolution cases for "%s" must be a non-empty list.', $runtime));
            }
            foreach ($cases as $case) {
                if (!is_array($case) || !is_string($case['path'] ?? null)) {
                    throw new \UnexpectedValueException(sprintf('Every "%s" resolution case needs a path.', $runtime));
                }
                $unit = $case['unit'] ?? null;
                $feature = $case['feature'] ?? null;
                $core = $case['core'] ?? null;
                if (!is_string($unit) && null !== $unit || !is_string($feature) && null !== $feature || !is_string($core) && null !== $core) {
                    throw new \UnexpectedValueException(sprintf('Resolution case "%s" has a non-string field.', $case['path']));
                }
                $relativeTo = $case['relativeTo'] ?? null;
                if (null !== $relativeTo && 'repository' !== $relativeTo) {
                    throw new \UnexpectedValueException(sprintf('Resolution case "%s" may only be relative to "repository".', $case['path']));
                }
                $expected = null === $unit ? null : new ResolvedUnit($unit, $feature, $core);

                yield $runtime.': '.$case['path'] => [$runtime, $case['path'], null !== $relativeTo, $expected];
            }
        }
    }

    private static function repositoryPath(string $relativePath): string
    {
        return dirname(__DIR__, 3).'/'.$relativePath;
    }
}
