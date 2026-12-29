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

    public function testEveryTypeHasABackground(): void
    {
        foreach (new BlockCatalog()->definitions() as $definition) {
            self::assertSame('background', array_last($definition->fields)?->name, $definition->type);
        }
        foreach (['automatic', 'light', 'tinted', 'primary'] as $background) {
            self::assertNull(self::validate([new Block('a', self::TEXT, ['text' => 'Text', 'background' => $background])]));
        }
        foreach ([['red', BlockProblemKind::ValueOfWrongType], [null, BlockProblemKind::ValueMissing]] as [$background, $kind]) {
            self::assertEquals(
                new BlocksInvalid([new BlockProblem(0, ['background'], $kind)]),
                self::validate([new Block('a', self::TEXT, ['text' => 'Text', 'background' => $background])]),
            );
        }
    }

    public function testEveryProblemIsReported(): void
    {
        self::assertEquals(new BlocksInvalid([
            new BlockProblem(0, ['text'], BlockProblemKind::ValueMissing),
            new BlockProblem(1, [], BlockProblemKind::IdDuplicate),
        ]), self::validate([new Block('a', self::TEXT, []), new Block('a', self::TEXT, ['text' => 'Text'])]));
    }

    /**
     * @param array<string, mixed> $values of a hero with a title
     */
    #[DataProvider('heroValues')]
    public function testValuesOfHeroFields(array $values, ?string $field, ?BlockProblemKind $kind): void
    {
        $expected = null === $field || null === $kind ? null : new BlocksInvalid([new BlockProblem(0, [$field], $kind)]);

        self::assertEquals($expected, self::validate([new Block('a', 'core/hero/v1', ['layout' => 'centered', 'title' => 'Titel', ...$values])]));
    }

    /**
     * @return iterable<string, array{array<string, mixed>, null|string, null|BlockProblemKind}>
     */
    public static function heroValues(): iterable
    {
        $image = static fn (?string $id, string $alt, bool $isDecorative): array => ['image' => ['id' => $id, 'alt' => $alt, 'isDecorative' => $isDecorative]];
        $link = static fn (string $label, ?string $pageId, ?string $url): array => ['primaryLink' => ['label' => $label, 'pageId' => $pageId, 'url' => $url]];

        yield 'unknown option' => [['layout' => 'diagonal'], 'layout', BlockProblemKind::ValueOfWrongType];

        yield 'no option' => [['layout' => null], 'layout', BlockProblemKind::ValueMissing];

        yield 'no image' => [$image(null, '', false), null, null];

        yield 'described image' => [$image('i', 'Das Haus', false), null, null];

        yield 'decorative image' => [$image('i', '', true), null, null];

        yield 'image without a description' => [$image('i', ' ', false), 'image', BlockProblemKind::AltMissing];

        yield 'long description' => [$image('i', str_repeat('ä', 301), false), 'image', BlockProblemKind::ValueTooLong];

        yield 'image with another key' => [['image' => ['id' => 'i', 'alt' => 'x', 'isDecorative' => false, 'url' => 'x']], 'image', BlockProblemKind::ValueOfWrongType];

        yield 'image as text' => [['image' => 'i'], 'image', BlockProblemKind::ValueOfWrongType];

        yield 'empty link' => [$link('', null, ''), null, null];

        yield 'link to a page' => [$link('Mehr', 'p', null), null, null];

        yield 'link to an address' => [$link('Mehr', null, 'https://verein.example/ü?a=b#c'), null, null];

        yield 'link to a mail address' => [$link('Schreib uns', null, 'mailto:info@verein.example'), null, null];

        yield 'link to a telephone' => [$link('Ruf an', null, 'tel:+49-30-1234'), null, null];

        yield 'link without a label' => [$link(' ', 'p', null), 'primaryLink', BlockProblemKind::LinkIncomplete];

        yield 'link without a target' => [$link('Mehr', null, null), 'primaryLink', BlockProblemKind::LinkIncomplete];

        yield 'link with two targets' => [$link('Mehr', 'p', 'https://verein.example'), 'primaryLink', BlockProblemKind::ValueOfWrongType];

        foreach (['javascript:alert(1)', 'JavaScript:alert(1)', "java\nscript:alert(1)", 'data:text/html,x', 'http://verein.example', '//verein.example', '/app/', 'https:verein.example', "https://verein.example\njavascript:x", 'mailto:', 'vbscript:x'] as $address) {
            yield 'link to '.json_encode($address) => [$link('Mehr', null, $address), 'primaryLink', BlockProblemKind::AddressInvalid];
        }
    }

    public function testAProblemInsideAListNamesItsEntry(): void
    {
        $image = ['id' => 'i', 'alt' => 'Haus', 'isDecorative' => false];
        $cards = static fn (mixed $cards): Block => new Block('a', 'core/image-cards/v1', ['cards' => $cards]);

        self::assertNull(self::validate([$cards([['image' => $image, 'title' => 'Eins']])]));
        self::assertEquals(new BlocksInvalid([
            new BlockProblem(0, ['cards', 0, 'color'], BlockProblemKind::FieldUnknown),
            new BlockProblem(0, ['cards', 0, 'title'], BlockProblemKind::ValueMissing),
            new BlockProblem(0, ['cards', 1, 'image'], BlockProblemKind::ValueMissing),
            new BlockProblem(0, ['cards', 2], BlockProblemKind::ValueOfWrongType),
        ]), self::validate([$cards([['image' => $image, 'color' => 'red'], ['title' => 'Zwei'], 'drei'])]));
        self::assertEquals(new BlocksInvalid([new BlockProblem(0, ['cards'], BlockProblemKind::TooFewEntries)]), self::validate([$cards([])]));
        self::assertEquals(new BlocksInvalid([new BlockProblem(0, ['cards'], BlockProblemKind::ValueOfWrongType)]), self::validate([$cards(['x' => []])]));
        self::assertEquals(
            new BlocksInvalid([new BlockProblem(0, ['cards'], BlockProblemKind::TooManyEntries)]),
            self::validate([$cards(array_fill(0, 13, ['image' => $image, 'title' => 'Karte']))]),
        );
    }

    /**
     * @param array<string, mixed> $entry  with only its required values
     * @param array<string, mixed> $values of the block besides the list
     */
    #[DataProvider('listBlocks')]
    public function testAListHoldsAFixedNumberOfEntries(string $type, string $list, array $entry, int $maximum, array $values = []): void
    {
        $block = static fn (int $count): Block => new Block('a', $type, [...$values, $list => array_fill(0, $count, $entry)]);

        self::assertNull(self::validate([$block(1)]));
        self::assertNull(self::validate([$block($maximum)]));
        self::assertEquals(new BlocksInvalid([new BlockProblem(0, [$list], BlockProblemKind::TooFewEntries)]), self::validate([$block(0)]));
        self::assertEquals(new BlocksInvalid([new BlockProblem(0, [$list], BlockProblemKind::TooManyEntries)]), self::validate([$block($maximum + 1)]));
        foreach (array_keys($entry) as $field) {
            self::assertEquals(
                new BlocksInvalid([new BlockProblem(0, [$list, 0, $field], BlockProblemKind::ValueMissing)]),
                self::validate([new Block('a', $type, [...$values, $list => [array_diff_key($entry, [$field => true])]])]),
            );
        }
    }

    /**
     * @return iterable<string, array{0: string, 1: string, 2: array<string, mixed>, 3: int, 4?: array<string, mixed>}>
     */
    public static function listBlocks(): iterable
    {
        yield 'features' => ['core/features/v1', 'features', ['icon' => 'home', 'title' => 'Zimmer'], 12, ['layout' => 'icons']];

        yield 'checklist' => ['core/checklist/v1', 'points', ['point' => 'Garten'], 20];

        yield 'timeline' => ['core/timeline/v1', 'entries', ['date' => '1901', 'title' => 'Gründung'], 30];

        yield 'statistics' => ['core/statistics/v1', 'statistics', ['number' => 'über 300', 'label' => 'Mitglieder'], 8];

        yield 'quotes' => ['core/quotes/v1', 'quotes', ['quote' => 'Schön.', 'name' => 'Max'], 12];

        yield 'faq' => ['core/faq/v1', 'entries', ['question' => 'Wo?', 'answer' => 'Hier.'], 30];
    }

    /**
     * @param list<Block> $blocks a missing background is automatic
     */
    private static function validate(array $blocks): ?BlocksInvalid
    {
        return new BlockValidator(new BlockCatalog())->validate(array_map(
            static fn (Block $block): Block => new Block($block->id, $block->type, $block->attributes + ['background' => 'automatic'], $block->children),
            $blocks,
        ));
    }
}
