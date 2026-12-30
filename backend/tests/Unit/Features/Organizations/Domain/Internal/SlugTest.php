<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Organizations\Domain\Internal;

use Kcms\Features\Organizations\Domain\Internal\Slug;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class SlugTest extends TestCase
{
    public function testTheSlugIsTheNameAndCityInLowerCaseAscii(): void
    {
        self::assertSame('askania-burgundia-bonn', Slug::of('Askania-Burgundia', 'Bonn'));
        self::assertSame('suevo-guestfalia-muenster', Slug::of('Suevo-Güstfalia', 'Münster'));
        self::assertSame('aehrenfeld-strasse-koeln', Slug::of('Ährenfeld (Straße)', 'Köln'));
        self::assertSame('ortszirkel-st-georg-tuebingen', Slug::of('  Ortszirkel St. Georg ', 'Tübingen!'));
    }

    public function testASlugWithoutLettersOrDigitsFallsBack(): void
    {
        self::assertSame('korporation', Slug::of('§§', '–'));
    }

    public function testTheSlugIsAtMost200Characters(): void
    {
        $slug = Slug::of(str_repeat('a', 250), 'Bonn');

        self::assertSame(str_repeat('a', 200), $slug);
        self::assertSame(200, strlen(Slug::numbered($slug, 12)));
        self::assertStringEndsWith('-12', Slug::numbered($slug, 12));
    }

    public function testANumberedSlugEndsWithItsNumber(): void
    {
        self::assertSame('zollern-tuebingen-2', Slug::numbered('zollern-tuebingen', 2));
    }
}
