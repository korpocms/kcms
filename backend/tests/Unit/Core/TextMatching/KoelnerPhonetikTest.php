<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\TextMatching;

use Kcms\Core\TextMatching\PublicApi\KoelnerPhonetik;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class KoelnerPhonetikTest extends TestCase
{
    #[DataProvider('references')]
    public function testCodesLikeTheReference(string $word, string $code): void
    {
        self::assertSame($code, KoelnerPhonetik::code($word));
    }

    /**
     * Reference values from the published description of the algorithm.
     *
     * @return iterable<string, array{string, string}>
     */
    public static function references(): iterable
    {
        yield 'Müller-Lüdenscheidt' => ['Müller-Lüdenscheidt', '65752682'];

        yield 'Wikipedia' => ['Wikipedia', '3412'];

        yield 'Breschnew' => ['Breschnew', '17863'];

        yield 'Meier' => ['Meier', '67'];

        yield 'Maier' => ['Maier', '67'];

        yield 'Mayer' => ['Mayer', '67'];

        yield 'Meyer' => ['Meyer', '67'];

        yield 'Müller' => ['Müller', '657'];

        yield 'Mueller' => ['Mueller', '657'];

        yield 'Schmidt' => ['Schmidt', '862'];

        yield 'Schmitt' => ['Schmitt', '862'];
    }

    #[DataProvider('contextRules')]
    public function testAppliesTheContextRules(string $word, string $code): void
    {
        self::assertSame($code, KoelnerPhonetik::code($word));
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function contextRules(): iterable
    {
        yield 'C at the start before A' => ['Ca', '4'];

        yield 'C at the start before R' => ['Cr', '47'];

        yield 'C at the start before E' => ['Ce', '8'];

        yield 'C after S' => ['Sca', '8'];

        yield 'C before K inside' => ['Ack', '04'];

        yield 'C before E inside' => ['Ace', '08'];

        yield 'D before C' => ['Adc', '08'];

        yield 'T before Z' => ['Atz', '08'];

        yield 'P before H' => ['Phi', '3'];

        yield 'P otherwise' => ['Pi', '1'];

        yield 'X after C' => ['Acx', '048'];

        yield 'X otherwise' => ['Ax', '048'];

        yield 'X after K' => ['Akx', '048'];

        yield 'H is skipped' => ['Aha', '0'];

        yield 'a vowel at the start stays' => ['Anna', '06'];

        yield 'sharp s' => ['Strauß', '8278'];
    }

    public function testTextWithoutLettersHasNoCode(): void
    {
        self::assertSame('', KoelnerPhonetik::code(''));
        self::assertSame('', KoelnerPhonetik::code('2024'));
        self::assertSame('', KoelnerPhonetik::code('hhh'));
    }
}
