<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Features\Website\Domain\Model\Field;
use Kcms\Features\Website\Domain\Model\ImageField;
use Kcms\Features\Website\Domain\Model\LinkField;
use Kcms\Features\Website\Domain\Model\ListField;

/**
 * Finds the images and pages that the values of blocks name, also those
 * inside lists.
 */
final readonly class BlockReferences
{
    public function __construct(private BlockCatalog $catalog) {}

    /**
     * @param list<Block> $blocks
     *
     * @return list<BlockReference>
     */
    public function images(array $blocks): array
    {
        return $this->find($blocks, ImageField::class, 'id');
    }

    /**
     * @param list<Block> $blocks
     *
     * @return list<BlockReference>
     */
    public function pages(array $blocks): array
    {
        return $this->find($blocks, LinkField::class, 'pageId');
    }

    /**
     * @param list<Block>         $blocks
     * @param class-string<Field> $kind   the kind of field whose values name something
     * @param string              $key    the key of the ID in such a value
     *
     * @return list<BlockReference>
     */
    private function find(array $blocks, string $kind, string $key): array
    {
        $references = [];
        foreach ($blocks as $index => $block) {
            foreach (self::idsIn($this->catalog->definition($block->type)->fields ?? [], $block->attributes, [], $kind, $key) as [$id, $path]) {
                $references[] = new BlockReference($id, $index, $path);
            }
        }

        return $references;
    }

    /**
     * @param list<Field>         $fields
     * @param array<mixed>        $values by the name of their field
     * @param list<int|string>    $path   leads to the values
     * @param class-string<Field> $kind
     *
     * @return list<array{string, list<int|string>}>
     */
    private static function idsIn(array $fields, array $values, array $path, string $kind, string $key): array
    {
        $ids = [];
        foreach ($fields as $field) {
            $value = $values[$field->name] ?? null;
            if (!is_array($value)) {
                continue;
            }
            $id = $value[$key] ?? null;
            if ($field instanceof $kind && is_string($id)) {
                $ids[] = [$id, [...$path, $field->name]];
            }
            if ($field instanceof ListField) {
                foreach (array_values($value) as $position => $entry) {
                    if (is_array($entry)) {
                        $ids = [...$ids, ...self::idsIn($field->fields, $entry, [...$path, $field->name, $position], $kind, $key)];
                    }
                }
            }
        }

        return $ids;
    }
}
