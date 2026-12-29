<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * A block type (ADR 023). A change that breaks stored blocks gets a new
 * type with a higher version instead.
 */
final readonly class BlockDefinition
{
    /**
     * @param string      $type   namespaced and versioned, such as "core/text/v1"
     * @param string      $label  the name the editor shows
     * @param list<Field> $fields in the order of the editor's form
     */
    public function __construct(
        public string $type,
        public string $label,
        public array $fields,
    ) {}
}
