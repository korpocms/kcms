<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Website\Domain;

use Kcms\Features\Website\Domain\Model\ParseSlugFailure;
use Kcms\Features\Website\Domain\Model\Slug;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class SlugTest extends TestCase
{
    public function testAnAsciiAddressIsAccepted(): void
    {
        $slug = Slug::parse('ueber-uns-2027');

        self::assertInstanceOf(Slug::class, $slug);
        self::assertSame('ueber-uns-2027', $slug->value);
    }

    #[DataProvider('refused')]
    public function testOtherAddressesAreRefused(string $input, ParseSlugFailure $failure): void
    {
        self::assertSame($failure, Slug::parse($input));
    }

    /**
     * @return iterable<string, array{string, ParseSlugFailure}>
     */
    public static function refused(): iterable
    {
        foreach (['', 'Haus', 'über-uns', 'a/b', '-a', 'a-', 'a--b', "a\n", '..'] as $input) {
            yield 'malformed '.json_encode($input) => [$input, ParseSlugFailure::Malformed];
        }

        yield 'too long' => [str_repeat('a', 101), ParseSlugFailure::TooLong];

        foreach (['api', 'app', 'content', 'dav', 'feeds'] as $input) {
            yield 'reserved '.$input => [$input, ParseSlugFailure::Reserved];
        }
    }
}
