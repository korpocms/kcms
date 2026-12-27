<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\TextMatching;

use Kcms\Core\TextMatching\PublicApi\NameResolver;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class NameResolverTest extends TestCase
{
    private const array STATUSES = ['Fux', 'Bursch', 'Inaktiver Bursch', 'Alter Herr'];

    public function testTheExactNameElseEveryNameAPrefixStarts(): void
    {
        self::assertSame(['Bursch'], self::names('bursch'));
        self::assertSame(['Bursch', 'Inaktiver Bursch'], self::names('bur'));
        self::assertSame(['Alter Herr'], self::names('alt he'));
    }

    public function testNamesAreNeverGuessedOrFoundByTheirMiddle(): void
    {
        self::assertSame([], self::names('Bursh'));
        self::assertSame([], self::names('ursc'));
    }

    public function testAStarIsAWildcardOverTheWholeName(): void
    {
        self::assertSame(['Bursch', 'Inaktiver Bursch'], self::names('*bursch'));
        self::assertSame(['Bursch'], self::names('bur*'));
        self::assertSame(['Alter Herr'], self::names('a*r'));
        self::assertSame(self::STATUSES, self::names('*'));
    }

    /**
     * @return list<string>
     */
    private static function names(string $typed): array
    {
        return NameResolver::resolve($typed, self::STATUSES, static fn (string $name): array => [$name]);
    }
}
