<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Features\Website\Domain\Model\Field;
use Kcms\Features\Website\Domain\Model\NumberField;
use Kcms\Features\Website\Domain\Model\RichTextField;
use Kcms\Features\Website\Domain\Model\TextField;

/**
 * Checks blocks against the definitions of their types before they are
 * stored (ADR 023). It reports every problem at once.
 */
final readonly class BlockValidator
{
    public function __construct(private BlockCatalog $catalog) {}

    /**
     * @param list<Block> $blocks
     */
    #[\NoDiscard]
    public function validate(array $blocks): ?BlocksInvalid
    {
        $problems = [];
        $ids = [];
        foreach ($blocks as $index => $block) {
            if (1 !== preg_match('/^[A-Za-z0-9-]{1,64}$/D', $block->id)) {
                $problems[] = new BlockProblem($index, [], BlockProblemKind::IdMalformed);
            } elseif (in_array($block->id, $ids, true)) {
                $problems[] = new BlockProblem($index, [], BlockProblemKind::IdDuplicate);
            }
            $ids[] = $block->id;
            $problems = [...$problems, ...$this->problemsOf($index, $block)];
        }

        return [] === $problems ? null : new BlocksInvalid($problems);
    }

    /**
     * What is wrong with the value of a field, or null if nothing is.
     */
    public static function problemOf(Field $field, mixed $value): ?BlockProblemKind
    {
        return match (true) {
            $field instanceof TextField => self::textProblem($value, $field->isRequired, $field->maxLength)
                ?? (is_string($value) && 1 === preg_match('/[\x00-\x1F\x7F]/', $value) ? BlockProblemKind::ValueNotOneLine : null),
            $field instanceof RichTextField => self::textProblem($value, $field->isRequired, $field->maxLength),
            $field instanceof NumberField => self::numberProblem($value, $field),
        };
    }

    /**
     * @return list<BlockProblem>
     */
    private function problemsOf(int $index, Block $block): array
    {
        $definition = $this->catalog->definition($block->type);
        if (null === $definition) {
            return [new BlockProblem($index, [], BlockProblemKind::TypeUnknown)];
        }
        $problems = [];
        if ([] !== $block->children) {
            $problems[] = new BlockProblem($index, [], BlockProblemKind::ChildrenNotAllowed);
        }
        $names = array_map(static fn (Field $field): string => $field->name, $definition->fields);
        foreach (array_keys($block->attributes) as $name) {
            if (!in_array($name, $names, true)) {
                $problems[] = new BlockProblem($index, [$name], BlockProblemKind::FieldUnknown);
            }
        }
        foreach ($definition->fields as $field) {
            $kind = self::problemOf($field, $block->attributes[$field->name] ?? null);
            if (null !== $kind) {
                $problems[] = new BlockProblem($index, [$field->name], $kind);
            }
        }

        return $problems;
    }

    private static function numberProblem(mixed $value, NumberField $field): ?BlockProblemKind
    {
        return match (true) {
            null === $value => BlockProblemKind::ValueMissing,
            !is_int($value) => BlockProblemKind::ValueOfWrongType,
            $value < $field->minimum || $value > $field->maximum => BlockProblemKind::ValueOutOfRange,
            default => null,
        };
    }

    private static function textProblem(mixed $value, bool $isRequired, int $maxLength): ?BlockProblemKind
    {
        return match (true) {
            null !== $value && !is_string($value) => BlockProblemKind::ValueOfWrongType,
            null === $value || '' === trim($value) => $isRequired ? BlockProblemKind::ValueMissing : null,
            mb_strlen($value, 'UTF-8') > $maxLength => BlockProblemKind::ValueTooLong,
            default => null,
        };
    }
}
