<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Domain\Internal;

use Kcms\Features\Installation\Domain\Internal\SetupCodes;
use Kcms\Features\Installation\Domain\Model\SetupCode;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class SetupCodesTest extends TestCase
{
    public function testGeneratedCodesDiffer(): void
    {
        $codes = new SetupCodes();
        $first = $codes->generate();
        $second = $codes->generate();

        self::assertInstanceOf(SetupCode::class, $first);
        self::assertInstanceOf(SetupCode::class, $second);
        self::assertNotSame($first->value, $second->value);
    }

    #[DataProvider('inputs')]
    public function testEnteredCodesAreNormalized(string $input, ?string $expected): void
    {
        self::assertSame($expected, new SetupCodes()->normalize($input));
    }

    /**
     * @return iterable<string, array{string, null|string}>
     */
    public static function inputs(): iterable
    {
        yield 'normalized' => ['ABCD-EFGH-JKMN', 'ABCD-EFGH-JKMN'];

        yield 'lower case with spaces' => [' abcd efgh jkmn ', 'ABCD-EFGH-JKMN'];

        yield 'without separators' => ['abcdefghjkmn', 'ABCD-EFGH-JKMN'];

        yield 'empty' => ['', null];

        yield 'other characters' => ['ABCD-EFGH-JKM!', null];

        yield 'incomplete group' => ['ABCD-EFG', null];
    }
}
