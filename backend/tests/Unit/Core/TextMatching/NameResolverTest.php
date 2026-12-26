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

    public function testTheFirstLevelThatFindsAnyWins(): void
    {
        self::assertSame(['Bursch'], self::names('bursch'));
        self::assertSame(['Bursch', 'Inaktiver Bursch'], self::names('bur'));
        self::assertSame(['Bursch', 'Inaktiver Bursch'], self::names('ursc'));
        self::assertSame(['Bursch', 'Inaktiver Bursch'], self::names('Bursh'));
        self::assertSame([], self::names('Qwer'));
    }

    public function testAStarSkipsExact(): void
    {
        self::assertSame(['Bursch', 'Inaktiver Bursch'], self::names('*bursch'));
        self::assertSame(['Alter Herr'], self::names('a*'));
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
