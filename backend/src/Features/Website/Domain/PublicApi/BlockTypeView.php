<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Features\Website\Domain\Model\BlockDefinition;

/**
 * A block type the editor offers, with the fields of its form.
 */
final readonly class BlockTypeView
{
    /**
     * @param string          $type   namespaced and versioned, such as "core/text/v1"
     * @param string          $label  the name the editor shows
     * @param list<FieldView> $fields in the order of the form
     */
    private function __construct(
        public string $type,
        public string $label,
        public array $fields,
    ) {}

    public static function of(BlockDefinition $definition): self
    {
        return new self($definition->type, $definition->label, array_map(FieldView::of(...), $definition->fields));
    }
}
