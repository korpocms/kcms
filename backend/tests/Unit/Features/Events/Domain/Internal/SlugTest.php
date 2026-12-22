<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Events\Domain\Internal;

use Kcms\Features\Events\Domain\Internal\Slug;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class SlugTest extends TestCase
{
    #[DataProvider('titles')]
    public function testASlugIsTheDayAndTheTitleInLowerCaseAscii(string $title, string $slug): void
    {
        self::assertSame($slug, Slug::of('2027-01-16', $title));
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function titles(): iterable
    {
        yield 'plain' => ['Weihnachtskneipe', '2027-01-16-weihnachtskneipe'];

        yield 'umlauts' => ['Großer Übungsabend für Ältere', '2027-01-16-grosser-uebungsabend-fuer-aeltere'];

        yield 'other characters' => ['Stammtisch @ „Löwen“ – 2. Teil!', '2027-01-16-stammtisch-loewen-2-teil'];

        yield 'accents become hyphens' => ['Café', '2027-01-16-caf'];

        yield 'nothing left' => ['!!!', '2027-01-16'];
    }

    public function testANumberTellsTakenSlugsApart(): void
    {
        self::assertSame('2027-01-16-kneipe-2', Slug::numbered('2027-01-16-kneipe', 2));
    }
}
