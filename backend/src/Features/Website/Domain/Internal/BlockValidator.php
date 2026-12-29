<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Features\Website\Domain\Model\ChoiceField;
use Kcms\Features\Website\Domain\Model\Field;
use Kcms\Features\Website\Domain\Model\ImageField;
use Kcms\Features\Website\Domain\Model\LinkAddress;
use Kcms\Features\Website\Domain\Model\LinkField;
use Kcms\Features\Website\Domain\Model\ListField;
use Kcms\Features\Website\Domain\Model\NumberField;
use Kcms\Features\Website\Domain\Model\RichTextField;
use Kcms\Features\Website\Domain\Model\TextField;

/**
 * Checks blocks against the definitions of their types before they are
 * stored (ADR 023). It reports every problem at once.
 */
final readonly class BlockValidator
{
    /** The most characters of an alternative text. */
    private const int ALT_LENGTH = 300;

    /** The most characters of the label of a link. */
    private const int LABEL_LENGTH = 100;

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
            $field instanceof ChoiceField => is_string($value) && $field->offers($value) ? null : self::missingOrWrong($value),
            $field instanceof ImageField => self::imageProblem($value, $field->isRequired),
            $field instanceof LinkField => self::linkProblem($value, $field->isRequired),
            $field instanceof ListField => match (true) {
                null !== $value && (!is_array($value) || !array_is_list($value)) => BlockProblemKind::ValueOfWrongType,
                count($value ?? []) < $field->minEntries => BlockProblemKind::TooFewEntries,
                count($value ?? []) > $field->maxEntries => BlockProblemKind::TooManyEntries,
                default => null,
            },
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

        return [...$problems, ...self::problemsOfValues($index, [], $definition->fields, $block->attributes)];
    }

    /**
     * The problems of the values of a block or of an entry of a list.
     *
     * @param list<int|string> $path   leads to the values
     * @param list<Field>      $fields
     * @param array<mixed>     $values by the name of their field
     *
     * @return list<BlockProblem>
     */
    private static function problemsOfValues(int $index, array $path, array $fields, array $values): array
    {
        $problems = [];
        $names = array_map(static fn (Field $field): string => $field->name, $fields);
        foreach (array_keys($values) as $name) {
            if (!in_array($name, $names, true)) {
                $problems[] = new BlockProblem($index, [...$path, $name], BlockProblemKind::FieldUnknown);
            }
        }
        foreach ($fields as $field) {
            $value = $values[$field->name] ?? null;
            $valuePath = [...$path, $field->name];
            $kind = self::problemOf($field, $value);
            if (null !== $kind) {
                $problems[] = new BlockProblem($index, $valuePath, $kind);
            }
            if (!$field instanceof ListField || !is_array($value) || BlockProblemKind::ValueOfWrongType === $kind) {
                continue;
            }
            foreach (array_values($value) as $position => $entry) {
                $problems = [...$problems, ...is_array($entry)
                    ? self::problemsOfValues($index, [...$valuePath, $position], $field->fields, $entry)
                    : [new BlockProblem($index, [...$valuePath, $position], BlockProblemKind::ValueOfWrongType)]];
            }
        }

        return $problems;
    }

    private static function missingOrWrong(mixed $value): BlockProblemKind
    {
        return null === $value ? BlockProblemKind::ValueMissing : BlockProblemKind::ValueOfWrongType;
    }

    /**
     * Whether the image exists is checked by ReferenceValidator.
     */
    private static function imageProblem(mixed $value, bool $isRequired): ?BlockProblemKind
    {
        if (null === $value) {
            return $isRequired ? BlockProblemKind::ValueMissing : null;
        }
        if (!is_array($value) || !self::hasKeys($value, ['id', 'alt', 'isDecorative'])) {
            return BlockProblemKind::ValueOfWrongType;
        }
        [$id, $alt, $isDecorative] = [$value['id'] ?? null, $value['alt'] ?? null, $value['isDecorative'] ?? null];
        if ((null !== $id && !is_string($id)) || !is_string($alt) || !is_bool($isDecorative)) {
            return BlockProblemKind::ValueOfWrongType;
        }

        return match (true) {
            null === $id => $isRequired ? BlockProblemKind::ValueMissing : null,
            !$isDecorative && '' === trim($alt) => BlockProblemKind::AltMissing,
            default => self::lineProblem($alt, self::ALT_LENGTH),
        };
    }

    /**
     * Whether the page exists is checked by ReferenceValidator.
     */
    private static function linkProblem(mixed $value, bool $isRequired): ?BlockProblemKind
    {
        if (null === $value) {
            return $isRequired ? BlockProblemKind::ValueMissing : null;
        }
        if (!is_array($value) || !self::hasKeys($value, ['label', 'pageId', 'url'])) {
            return BlockProblemKind::ValueOfWrongType;
        }
        [$label, $pageId, $url] = [$value['label'] ?? null, $value['pageId'] ?? null, $value['url'] ?? null];
        if (!is_string($label) || (null !== $pageId && !is_string($pageId)) || (null !== $url && !is_string($url)) || (null !== $pageId && null !== $url)) {
            return BlockProblemKind::ValueOfWrongType;
        }
        $hasLabel = '' !== trim($label);
        $hasTarget = null !== $pageId || '' !== trim($url ?? '');

        return match (true) {
            !$hasLabel && !$hasTarget => $isRequired ? BlockProblemKind::ValueMissing : null,
            !$hasLabel || !$hasTarget => BlockProblemKind::LinkIncomplete,
            null !== $url && !LinkAddress::isAllowed(trim($url)) => BlockProblemKind::AddressInvalid,
            default => self::lineProblem($label, self::LABEL_LENGTH),
        };
    }

    private static function lineProblem(string $value, int $maxLength): ?BlockProblemKind
    {
        return match (true) {
            mb_strlen($value, 'UTF-8') > $maxLength => BlockProblemKind::ValueTooLong,
            1 === preg_match('/[\x00-\x1F\x7F]/', $value) => BlockProblemKind::ValueNotOneLine,
            default => null,
        };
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

    /**
     * @param array<mixed> $value
     * @param list<string> $keys
     */
    private static function hasKeys(array $value, array $keys): bool
    {
        return count($value) === count($keys) && array_all($keys, static fn (string $key): bool => array_key_exists($key, $value));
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
