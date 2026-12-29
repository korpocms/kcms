<?php

declare(strict_types=1);

namespace Kcms\Features\Website\DataAccess;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Website\Domain\Model\Block;

/**
 * The JSON of the blocks in a revision (ADR 022):
 * [{"id", "type", "attributes": {…}, "children": […]}, …].
 */
final readonly class BlockJson
{
    /**
     * @param list<Block> $blocks
     */
    public static function encode(array $blocks): string
    {
        try {
            return json_encode(array_map(self::document(...), $blocks), JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        } catch (\JsonException $e) {
            throw new Unrecoverable('blocks hold only validated values of decoded JSON, which encode again', $e);
        }
    }

    /**
     * @return DecodeBlocksFailure|list<Block>
     */
    #[\NoDiscard]
    public static function decode(string $json): array|DecodeBlocksFailure
    {
        try {
            $documents = json_decode($json, true, flags: JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return DecodeBlocksFailure::NotJson;
        }

        return self::blocks($documents) ?? DecodeBlocksFailure::UnexpectedShape;
    }

    /**
     * @return array{id: string, type: string, attributes: \stdClass, children: list<mixed>}
     */
    private static function document(Block $block): array
    {
        return [
            'id' => $block->id,
            'type' => $block->type,
            // An object even without attributes, where an array would be [].
            'attributes' => (object) $block->attributes,
            'children' => array_map(self::document(...), $block->children),
        ];
    }

    /**
     * @return null|list<Block> null if a part has an unexpected shape
     */
    private static function blocks(mixed $documents): ?array
    {
        if (!is_array($documents) || !array_is_list($documents)) {
            return null;
        }
        $blocks = [];
        foreach ($documents as $document) {
            $block = is_array($document) ? self::block($document) : null;
            if (null === $block) {
                return null;
            }
            $blocks[] = $block;
        }

        return $blocks;
    }

    /**
     * @param array<mixed> $document
     */
    private static function block(array $document): ?Block
    {
        $id = $document['id'] ?? null;
        $type = $document['type'] ?? null;
        $stored = $document['attributes'] ?? null;
        $children = self::blocks($document['children'] ?? null);
        if (!is_string($id) || !is_string($type) || !is_array($stored) || null === $children) {
            return null;
        }
        $attributes = [];
        foreach ($stored as $name => $value) {
            $attributes[(string) $name] = $value;
        }

        return new Block($id, $type, $attributes, $children);
    }
}
