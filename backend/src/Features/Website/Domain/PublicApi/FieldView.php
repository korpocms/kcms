<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Features\Website\Domain\Model\Field;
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
     * @param string   $label     the name the editor shows
     * @param null|int $maxLength in characters, for text
     * @param null|int $minimum   the lowest number
     * @param null|int $maximum   the highest number
     * @param null|int $default   the number a new block starts with
     */
    private function __construct(
        public string $name,
        public string $label,
        public FieldKind $kind,
        public bool $isRequired,
        public ?int $maxLength = null,
        public ?int $minimum = null,
        public ?int $maximum = null,
        public ?int $default = null,
    ) {}

    public static function of(Field $field): self
    {
        return match (true) {
            $field instanceof TextField => new self($field->name, $field->label, FieldKind::Text, $field->isRequired, $field->maxLength),
            $field instanceof RichTextField => new self($field->name, $field->label, FieldKind::RichText, $field->isRequired, $field->maxLength),
            $field instanceof NumberField => new self($field->name, $field->label, FieldKind::Number, $field->isRequired, minimum: $field->minimum, maximum: $field->maximum, default: $field->default),
        };
    }
}
