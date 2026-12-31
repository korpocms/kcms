<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Internal\CheckPhpRequirementFailure;
use Kcms\Features\Packages\Domain\Internal\PhpRequirement;
use Kcms\Features\Packages\Domain\Model\IndexEntry;
use Kcms\Features\Packages\Domain\Model\PackageType;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class PhpRequirementTest extends TestCase
{
    /**
     * @param array<string, string> $requires
     */
    #[DataProvider('requirements')]
    public function testARequirementIsComparedWithThePhpVersion(array $requires, ?CheckPhpRequirementFailure $failure): void
    {
        $entry = new IndexEntry('kcms-core', PackageType::Core, '0.1.1', $requires, [], 'packages/a.zip', 1, str_repeat('0', 64));

        self::assertSame($failure, new PhpRequirement('8.5.3')->check($entry));
    }

    /**
     * @return iterable<string, array{array<string, string>, ?CheckPhpRequirementFailure}>
     */
    public static function requirements(): iterable
    {
        yield 'satisfied' => [['php' => '>=8.5'], null];

        yield 'newer PHP needed' => [['php' => '>=8.6'], CheckPhpRequirementFailure::NotSatisfied];

        yield 'no constraint' => [['php' => 'eight'], CheckPhpRequirementFailure::InvalidConstraint];

        yield 'no requirement' => [[], null];
    }
}
