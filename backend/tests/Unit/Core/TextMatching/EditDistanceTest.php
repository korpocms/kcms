<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\TextMatching;

use Kcms\Core\TextMatching\PublicApi\EditDistance;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class EditDistanceTest extends TestCase
{
    #[DataProvider('pairs')]
    public function testCountsCharactersNotBytes(string $a, string $b, int $distance): void
    {
        self::assertSame($distance, EditDistance::between($a, $b));
        self::assertSame($distance, EditDistance::between($b, $a));
    }

    /**
     * @return iterable<string, array{string, string, int}>
     */
    public static function pairs(): iterable
    {
        yield 'equal' => ['muller', 'muller', 0];

        yield 'one replaced' => ['muller', 'moller', 1];

        yield 'one inserted' => ['muler', 'muller', 1];

        yield 'one deleted' => ['mueller', 'muller', 1];

        yield 'two changes' => ['kitten', 'sitting', 3];

        yield 'umlaut replaced counts once' => ['müller', 'möller', 1];

        yield 'umlaut against a plain letter counts once' => ['müller', 'muller', 1];

        yield 'from empty' => ['', 'abc', 3];

        yield 'to empty' => ['äbc', '', 3];
    }

    public function testAllowsMoreChangesForLongerWords(): void
    {
        self::assertSame(0, EditDistance::allowed('mayr'));
        self::assertSame(0, EditDistance::allowed('müll'));
        self::assertSame(1, EditDistance::allowed('meier'));
        self::assertSame(1, EditDistance::allowed('rechnung'));
        self::assertSame(2, EditDistance::allowed('protokoll'));
        self::assertSame(2, EditDistance::allowed('ludenscheidt'));
    }
}
