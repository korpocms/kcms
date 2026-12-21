<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\Release;

use Kcms\Tools\Release\PackageEntry;
use Kcms\Tools\Release\RepositoryIndex;
use Kcms\Tools\Release\SemVer;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class RepositoryIndexTest extends TestCase
{
    public function testBuildMergesAndSortsByIdThenVersionPrecedence(): void
    {
        $records = [
            self::entry('kcms-core', '1.10.0'),
            self::entry('example', '2.0.0'),
            self::entry('kcms-core', '1.2.0'),
            self::entry('kcms-core', '1.10.0-rc.1'),
            self::entry('kcms-core', '1.10.0-beta.11'),
        ];

        $index = RepositoryIndex::build('kcms', $records, self::entry('kcms-core', '1.10.0-beta.2'), 2, 1);

        self::assertSame(
            [
                'example 2.0.0',
                'kcms-core 1.2.0',
                'kcms-core 1.10.0-beta.2',
                'kcms-core 1.10.0-beta.11',
                'kcms-core 1.10.0-rc.1',
                'kcms-core 1.10.0',
            ],
            array_map(static fn (PackageEntry $p): string => $p->id.' '.$p->version, $index->packages),
        );
        self::assertSame(2, $index->sequence);
        self::assertSame('kcms', $index->repository);
    }

    public function testBuildAcceptsTheFirstPublication(): void
    {
        $index = RepositoryIndex::build('kcms', [], self::entry('kcms-core', '0.0.0-dev.20261219T120000Z'), 1, 0);

        self::assertCount(1, $index->packages);
    }

    public function testBuildWithoutANewEntryListsTheRecords(): void
    {
        $index = RepositoryIndex::build('kcms', [self::entry('kcms-core', '1.1.0'), self::entry('kcms-core', '1.0.0')], null, 3, 2);

        self::assertSame(['kcms-core 1.0.0', 'kcms-core 1.1.0'], self::names($index));
    }

    public function testBuildWithoutRecordsOrANewEntryIsEmpty(): void
    {
        self::assertSame([], RepositoryIndex::build('kcms', [], null, 1, 0)->packages);
    }

    public function testBuildAppliesRetentionAfterSorting(): void
    {
        $records = [
            self::entry('kcms-core', '1.1.0'),
            self::entry('kcms-core', '1.0.0'),
            self::entry('kcms-core', '1.0.1'),
            self::entry('kcms-core', '1.2.0-alpha.1'),
        ];

        $index = RepositoryIndex::build('kcms', $records, self::entry('kcms-core', '1.2.0-alpha.2'), 2, 1, null, 2);

        self::assertSame(['kcms-core 1.0.1', 'kcms-core 1.1.0', 'kcms-core 1.2.0-alpha.1', 'kcms-core 1.2.0-alpha.2'], self::names($index));
    }

    public function testBuildChecksDuplicatesAmongVersionsRetentionWouldDrop(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('Package kcms-core 1.0.0+b already exists');

        $records = [self::entry('kcms-core', '1.0.0'), self::entry('kcms-core', '1.0.0+b'), self::entry('kcms-core', '1.0.1')];

        RepositoryIndex::build('kcms', $records, null, 2, 1, null, 1);
    }

    #[DataProvider('nonIncreasingSequences')]
    public function testBuildRejectsSequenceThatDoesNotIncrease(int $sequence, int $previous): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('must be greater than the last published sequence');

        RepositoryIndex::build('kcms', [], self::entry('kcms-core', '1.0.0'), $sequence, $previous);
    }

    /**
     * @return iterable<string, array{int, int}>
     */
    public static function nonIncreasingSequences(): iterable
    {
        yield 'equal' => [5, 5];

        yield 'lower' => [4, 5];
    }

    public function testBuildRejectsDuplicateVersion(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('Package kcms-core 1.0.0 already exists');

        RepositoryIndex::build('kcms', [self::entry('kcms-core', '1.0.0')], self::entry('kcms-core', '1.0.0'), 2, 1);
    }

    public function testBuildRejectsVersionThatDiffersOnlyInBuildMetadata(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('already exists');

        RepositoryIndex::build('kcms', [self::entry('kcms-core', '1.0.0+a')], self::entry('kcms-core', '1.0.0+b'), 2, 1);
    }

    public function testBuildAllowsTheSameVersionForDifferentPackages(): void
    {
        $index = RepositoryIndex::build('kcms', [self::entry('example', '1.0.0')], self::entry('kcms-core', '1.0.0'), 2, 1);

        self::assertCount(2, $index->packages);
    }

    public function testToJsonIsDeterministic(): void
    {
        $a = RepositoryIndex::build('kcms', [self::entry('b', '1.0.0'), self::entry('a', '1.0.0')], self::entry('a', '0.9.0'), 3, 2);
        $b = RepositoryIndex::build('kcms', [self::entry('a', '0.9.0'), self::entry('a', '1.0.0')], self::entry('b', '1.0.0'), 3, 2);

        self::assertSame($a->toJson(), $b->toJson());
    }

    public function testToJsonFormat(): void
    {
        $index = new RepositoryIndex('kcms', 7, [
            new PackageEntry('example', 'plugin', '1.0.0', [], 'packages/example/example-1.0.0.zip', 42, str_repeat('ab', 32)),
        ]);

        self::assertSame(
            <<<'JSON'
                {
                    "format": 1,
                    "repository": "kcms",
                    "sequence": 7,
                    "packages": [
                        {
                            "id": "example",
                            "type": "plugin",
                            "version": "1.0.0",
                            "requires": {},
                            "location": "packages/example/example-1.0.0.zip",
                            "size": 42,
                            "sha256": "abababababababababababababababababababababababababababababababab"
                        }
                    ]
                }

                JSON,
            $index->toJson(),
        );
    }

    public function testToJsonPlacesTheExpiryAfterTheSequence(): void
    {
        $index = RepositoryIndex::build('kcms', [], self::entry('kcms-core', '1.0.0'), 2, 1, '2027-01-04T00:00:00Z');

        $data = json_decode($index->toJson(), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($data);

        self::assertSame(['format', 'repository', 'sequence', 'expires', 'packages'], array_keys($data));
        self::assertSame('2027-01-04T00:00:00Z', $data['expires']);
    }

    #[DataProvider('invalidExpiries')]
    public function testRejectsAnExpiryThatIsNotUtcRfc3339(string $expires): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('RFC 3339 UTC');

        new RepositoryIndex('kcms', 1, [], $expires);
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function invalidExpiries(): iterable
    {
        yield 'offset' => ['2027-01-04T00:00:00+01:00'];

        yield 'fraction' => ['2027-01-04T00:00:00.5Z'];

        yield 'date only' => ['2027-01-04'];

        yield 'impossible date' => ['2027-02-30T00:00:00Z'];

        yield 'lowercase separator' => ['2027-01-04t00:00:00z'];
    }

    #[DataProvider('versionPairs')]
    public function testSemVerPrecedence(string $a, string $b, int $expected): void
    {
        self::assertSame($expected, SemVer::compare($a, $b));
        self::assertSame(-$expected, SemVer::compare($b, $a));
    }

    /**
     * @return iterable<string, array{string, string, int}>
     */
    public static function versionPairs(): iterable
    {
        yield 'major' => ['1.0.0', '2.0.0', -1];

        yield 'numeric not lexical' => ['1.9.0', '1.10.0', -1];

        yield 'patch' => ['1.0.1', '1.0.0', 1];

        yield 'prerelease below release' => ['1.0.0-alpha', '1.0.0', -1];

        yield 'release above prerelease' => ['1.0.0', '1.0.0-rc.1', 1];

        yield 'numeric identifiers numerically' => ['1.0.0-beta.2', '1.0.0-beta.11', -1];

        yield 'numeric below alphanumeric' => ['1.0.0-1', '1.0.0-alpha', -1];

        yield 'alphanumeric in ASCII order' => ['1.0.0-alpha', '1.0.0-beta', -1];

        yield 'longer prerelease above prefix' => ['1.0.0-alpha.1', '1.0.0-alpha', 1];

        yield 'build metadata ignored' => ['1.0.0+a', '1.0.0+b', 0];

        yield 'beyond integer range' => ['99999999999999999999.0.0', '100000000000000000000.0.0', -1];

        yield 'timestamped dev builds' => ['0.0.0-dev.20261219T120000Z', '0.0.0-dev.20261220T080000Z', -1];
    }

    /**
     * @return list<string>
     */
    private static function names(RepositoryIndex $index): array
    {
        return array_map(static fn (PackageEntry $p): string => $p->id.' '.$p->version, $index->packages);
    }

    private static function entry(string $id, string $version): PackageEntry
    {
        return new PackageEntry($id, 'core', $version, ['php' => '>=8.5'], "packages/{$id}/{$id}-{$version}.zip", 100, str_repeat('0', 64));
    }
}
