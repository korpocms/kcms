<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Internal\ParseSemanticVersionFailure;
use Kcms\Features\Packages\Domain\Internal\SemanticVersion;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class SemanticVersionTest extends TestCase
{
    #[DataProvider('versionPairs')]
    public function testPrecedence(string $a, string $b, int $expected): void
    {
        self::assertSame($expected, SemanticVersion::ofChecked($a)->compareTo(SemanticVersion::ofChecked($b)));
        self::assertSame(-$expected, SemanticVersion::ofChecked($b)->compareTo(SemanticVersion::ofChecked($a)));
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

        yield 'numeric identifiers numerically' => ['1.0.0-beta.2', '1.0.0-beta.11', -1];

        yield 'numeric below alphanumeric' => ['1.0.0-1', '1.0.0-alpha', -1];

        yield 'alphanumeric in ASCII order' => ['1.0.0-alpha', '1.0.0-beta', -1];

        yield 'longer prerelease above prefix' => ['1.0.0-alpha.1', '1.0.0-alpha', 1];

        yield 'build metadata ignored' => ['1.0.0+a', '1.0.0+b', 0];

        yield 'beyond integer range' => ['99999999999999999999.0.0', '100000000000000000000.0.0', -1];
    }

    #[DataProvider('invalidVersions')]
    public function testRejectsInvalidVersions(string $version): void
    {
        self::assertFalse(SemanticVersion::isValid($version));
        self::assertSame(ParseSemanticVersionFailure::Malformed, SemanticVersion::parse($version));
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function invalidVersions(): iterable
    {
        yield 'two parts' => ['1.0'];

        yield 'leading zero' => ['01.0.0'];

        yield 'leading v' => ['v1.0.0'];

        yield 'trailing newline' => ["1.0.0\n"];

        yield 'leading zero in numeric prerelease' => ['1.0.0-01'];
    }

    public function testKnowsPrereleases(): void
    {
        self::assertTrue(SemanticVersion::ofChecked('1.0.0-rc.1')->isPrerelease());
        self::assertFalse(SemanticVersion::ofChecked('1.0.0+build')->isPrerelease());
    }
}
