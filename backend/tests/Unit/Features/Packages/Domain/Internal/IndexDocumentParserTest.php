<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Internal\IndexDocumentParser;
use Kcms\Features\Packages\Domain\Internal\IndexFieldsMalformed;
use Kcms\Features\Packages\Domain\Internal\IndexMalformed;
use Kcms\Features\Packages\Domain\Internal\IndexPackageDefect;
use Kcms\Features\Packages\Domain\Internal\IndexPackageMalformed;
use Kcms\Features\Packages\Domain\Internal\ParseIndexFailure;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The index parser on its own. SignedIndexVerifierTest covers it behind
 * the signature check; these are the cases that test leaves out.
 *
 * @internal
 *
 * @coversNothing
 */
final class IndexDocumentParserTest extends TestCase
{
    public function testParsesAWellFormedIndex(): void
    {
        $parsed = new IndexDocumentParser()->parse(self::index());

        self::assertIsArray($parsed);
        self::assertSame('kcms-official', $parsed['repository']);
        self::assertSame(3, $parsed['sequence']);
        self::assertNull($parsed['expires']);
        self::assertCount(1, $parsed['packages']);
    }

    #[DataProvider('malformedIndexes')]
    public function testRejectsAMalformedIndex(string $bytes, ParseIndexFailure $failure): void
    {
        self::assertEquals($failure, new IndexDocumentParser()->parse($bytes));
    }

    /**
     * @return iterable<string, array{string, ParseIndexFailure}>
     */
    public static function malformedIndexes(): iterable
    {
        yield 'not JSON' => ['{', IndexMalformed::NotJson];

        yield 'too deep' => [self::index(['packages' => [[[[[[1]]]]]]]), IndexMalformed::NotJson];

        yield 'string' => ['"index"', IndexMalformed::NotObject];

        yield 'no format' => [self::index(['format' => null]), IndexMalformed::UnsupportedFormat];

        yield 'missing fields' => ['{"format": 1, "repository": "kcms-official", "unknown": 1}', new IndexFieldsMalformed(null, ['sequence', 'packages'], ['unknown'])];

        yield 'blank repository' => [self::index(['repository' => ' ']), IndexMalformed::InvalidRepository];

        yield 'package as string' => [self::index(['packages' => ['kcms-core']]), new IndexPackageMalformed(IndexPackageDefect::NotObject, 0)];

        yield 'uppercase id' => [self::index(['packages' => [['id' => 'KCMS'] + self::core()]]), new IndexPackageMalformed(IndexPackageDefect::InvalidId, 0)];

        yield 'provides as list' => [self::index(['packages' => [['provides' => ['0.1.0']] + self::core()]]), new IndexPackageMalformed(IndexPackageDefect::InvalidProvides, 0, 'kcms-core', '1.2.0')];

        yield 'provided contract not SemVer' => [self::index(['packages' => [['provides' => ['contracts' => ['1']]] + self::core()]]), new IndexPackageMalformed(IndexPackageDefect::InvalidProvidedContract, 0, 'kcms-core', '1.2.0')];

        yield 'provided contract twice' => [self::index(['packages' => [['provides' => ['contracts' => ['0.1.0', '0.1.0']]] + self::core()]]), new IndexPackageMalformed(IndexPackageDefect::DuplicateProvidedContract, 0, 'kcms-core', '1.2.0')];

        yield 'empty constraint' => [self::index(['packages' => [['requires' => ['php' => '']] + self::core()]]), new IndexPackageMalformed(IndexPackageDefect::InvalidRequirement, 0, 'kcms-core', '1.2.0')];
    }

    /**
     * @param array<string, mixed> $override
     */
    private static function index(array $override = []): string
    {
        $index = array_filter($override + [
            'format' => 1,
            'repository' => 'kcms-official',
            'sequence' => 3,
            'packages' => [self::core()],
        ], static fn (mixed $value): bool => null !== $value);
        if (is_array($index['packages'])) {
            // JSON objects for requirements, as the release tooling writes them.
            $index['packages'] = array_map(
                static fn (mixed $package): mixed => is_array($package) && is_array($package['requires'] ?? null) ? ['requires' => (object) $package['requires']] + $package : $package,
                $index['packages'],
            );
        }

        return json_encode($index, JSON_THROW_ON_ERROR);
    }

    /**
     * @return array<string, mixed>
     */
    private static function core(): array
    {
        return [
            'id' => 'kcms-core',
            'type' => 'core',
            'version' => '1.2.0',
            'requires' => ['php' => '>=8.5'],
            'location' => 'packages/kcms-core/kcms-core-1.2.0.zip',
            'size' => 4096,
            'sha256' => str_repeat('cd', 32),
        ];
    }
}
