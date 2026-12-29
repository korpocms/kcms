<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Website\Domain;

use Kcms\Features\Website\Domain\Internal\BlockCatalog;
use Kcms\Features\Website\Domain\Internal\BlockProblem;
use Kcms\Features\Website\Domain\Internal\BlockProblemKind;
use Kcms\Features\Website\Domain\Internal\BlocksInvalid;
use Kcms\Features\Website\Domain\Internal\BlockValidator;
use Kcms\Features\Website\Domain\Model\Block;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class BlockValidatorTest extends TestCase
{
    private const string TEXT = 'core/text/v1';

    private const string EVENTS = 'core/events/v1';

    public function testValidBlocksPass(): void
    {
        self::assertNull(self::validate([]));
        self::assertNull(self::validate([
            new Block('a', self::TEXT, ['title' => 'Über uns', 'text' => "Eins\n\nZwei"]),
            new Block('b', self::TEXT, ['text' => str_repeat('ä', 20000)]),
            new Block('c', self::EVENTS, ['count' => 1]),
            new Block('d', self::EVENTS, ['title' => 'Termine', 'count' => 20]),
        ]));
    }

    #[DataProvider('invalidBlocks')]
    public function testAProblemNamesItsField(Block $block, ?string $field, BlockProblemKind $kind): void
    {
        self::assertEquals(new BlocksInvalid([new BlockProblem(0, null === $field ? [] : [$field], $kind)]), self::validate([$block]));
    }

    /**
     * @return iterable<string, array{Block, null|string, BlockProblemKind}>
     */
    public static function invalidBlocks(): iterable
    {
        $text = ['text' => 'Text'];

        yield 'malformed ID' => [new Block('a b', self::TEXT, $text), null, BlockProblemKind::IdMalformed];

        yield 'unknown type' => [new Block('a', 'core/text/v2', $text), null, BlockProblemKind::TypeUnknown];

        yield 'children' => [new Block('a', self::TEXT, $text, [new Block('b', self::TEXT, $text)]), null, BlockProblemKind::ChildrenNotAllowed];

        yield 'unknown field' => [new Block('a', self::TEXT, [...$text, 'color' => 'red']), 'color', BlockProblemKind::FieldUnknown];

        yield 'missing value' => [new Block('a', self::TEXT, []), 'text', BlockProblemKind::ValueMissing];

        yield 'blank value' => [new Block('a', self::TEXT, ['text' => " \n"]), 'text', BlockProblemKind::ValueMissing];

        yield 'wrong type' => [new Block('a', self::TEXT, ['text' => ['x']]), 'text', BlockProblemKind::ValueOfWrongType];

        yield 'too long' => [new Block('a', self::TEXT, ['text' => str_repeat('ä', 20001)]), 'text', BlockProblemKind::ValueTooLong];

        yield 'two lines in a title' => [new Block('a', self::TEXT, [...$text, 'title' => "a\nb"]), 'title', BlockProblemKind::ValueNotOneLine];

        yield 'missing number' => [new Block('a', self::EVENTS, []), 'count', BlockProblemKind::ValueMissing];

        yield 'number as text' => [new Block('a', self::EVENTS, ['count' => '5']), 'count', BlockProblemKind::ValueOfWrongType];

        yield 'fraction' => [new Block('a', self::EVENTS, ['count' => 1.5]), 'count', BlockProblemKind::ValueOfWrongType];

        yield 'number too low' => [new Block('a', self::EVENTS, ['count' => 0]), 'count', BlockProblemKind::ValueOutOfRange];

        yield 'number too high' => [new Block('a', self::EVENTS, ['count' => 21]), 'count', BlockProblemKind::ValueOutOfRange];
    }

    public function testEveryProblemIsReported(): void
    {
        self::assertEquals(new BlocksInvalid([
            new BlockProblem(0, ['text'], BlockProblemKind::ValueMissing),
            new BlockProblem(1, [], BlockProblemKind::IdDuplicate),
        ]), self::validate([new Block('a', self::TEXT, []), new Block('a', self::TEXT, ['text' => 'Text'])]));
    }

    /**
     * @param list<Block> $blocks
     */
    private static function validate(array $blocks): ?BlocksInvalid
    {
        return new BlockValidator(new BlockCatalog())->validate($blocks);
    }
}
