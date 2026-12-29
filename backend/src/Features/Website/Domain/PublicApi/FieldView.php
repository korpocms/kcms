<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Features\Website\Domain\Model\ChoiceField;
use Kcms\Features\Website\Domain\Model\ChoiceOption;
use Kcms\Features\Website\Domain\Model\Field;
use Kcms\Features\Website\Domain\Model\ImageField;
use Kcms\Features\Website\Domain\Model\LinkField;
use Kcms\Features\Website\Domain\Model\ListField;
use Kcms\Features\Website\Domain\Model\NumberField;
use Kcms\Features\Website\Domain\Model\RichTextField;
use Kcms\Features\Website\Domain\Model\TextField;

/**
 * One field of a block type, as the editor builds its form from it. The
 * rules that only some kinds have are null for the others.
 */
final readonly class FieldView
{
    /**
     * @param string                     $label      the name the editor shows
     * @param null|int                   $maxLength  in characters, for text
     * @param null|list<FieldOptionView> $options    for a choice; the first is the default
     * @param null|string                $entryLabel the name of one entry, for a list
     * @param null|list<self>            $fields     those of each entry, for a list
     * @param null|int                   $minEntries for a list
     * @param null|int                   $maxEntries for a list
     * @param null|int                   $minimum    the lowest number
     * @param null|int                   $maximum    the highest number
     * @param null|int                   $default    the number a new block starts with
     */
    private function __construct(
        public string $name,
        public string $label,
        public FieldKind $kind,
        public bool $isRequired,
        public ?int $maxLength = null,
        public ?array $options = null,
        public ?string $entryLabel = null,
        public ?array $fields = null,
        public ?int $minEntries = null,
        public ?int $maxEntries = null,
        public ?int $minimum = null,
        public ?int $maximum = null,
        public ?int $default = null,
    ) {}

    public static function of(Field $field): self
    {
        return match (true) {
            $field instanceof TextField => new self($field->name, $field->label, FieldKind::Text, $field->isRequired, $field->maxLength),
            $field instanceof RichTextField => new self($field->name, $field->label, FieldKind::RichText, $field->isRequired, $field->maxLength),
            $field instanceof ImageField => new self($field->name, $field->label, FieldKind::Image, $field->isRequired),
            $field instanceof LinkField => new self($field->name, $field->label, FieldKind::Link, $field->isRequired),
            $field instanceof ChoiceField => new self(
                $field->name,
                $field->label,
                FieldKind::Choice,
                $field->isRequired,
                options: array_map(static fn (ChoiceOption $option): FieldOptionView => new FieldOptionView($option->value, $option->label), $field->options),
            ),
            $field instanceof ListField => new self(
                $field->name,
                $field->label,
                FieldKind::List,
                $field->isRequired,
                entryLabel: $field->entryLabel,
                fields: array_map(self::of(...), $field->fields),
                minEntries: $field->minEntries,
                maxEntries: $field->maxEntries,
            ),
            $field instanceof NumberField => new self($field->name, $field->label, FieldKind::Number, $field->isRequired, minimum: $field->minimum, maximum: $field->maximum, default: $field->default),
        };
    }
}
