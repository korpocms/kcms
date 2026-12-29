<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * The values of a block by the name of their field. A value that is
 * missing or of another type, such as one of a field that a later release
 * added, reads as empty.
 */
final readonly class BlockValues
{
    /**
     * @param array<string, mixed> $values
     */
    public function __construct(private array $values) {}

    /**
     * The value of a text or rich text field, without white space around it.
     */
    public function text(string $field): string
    {
        $value = $this->values[$field] ?? null;

        return is_string($value) ? trim($value) : '';
    }

    /**
     * The value of a number field, or null without one.
     */
    public function number(string $field): ?int
    {
        $value = $this->values[$field] ?? null;

        return is_int($value) ? $value : null;
    }

    /**
     * The value of the option of a choice field, empty if there is none.
     */
    public function choice(string $field): string
    {
        return $this->text($field);
    }

    public function image(string $field): ImageValue
    {
        $value = $this->object($field);
        $id = $value['id'] ?? null;
        $alt = $value['alt'] ?? null;

        return new ImageValue(is_string($id) ? $id : null, is_string($alt) ? trim($alt) : '', true === ($value['isDecorative'] ?? null));
    }

    public function link(string $field): LinkValue
    {
        $value = $this->object($field);
        $label = $value['label'] ?? null;
        $pageId = $value['pageId'] ?? null;
        $url = $value['url'] ?? null;

        return new LinkValue(is_string($label) ? trim($label) : '', is_string($pageId) ? $pageId : null, is_string($url) ? trim($url) : null);
    }

    /**
     * The values of each entry of a list field.
     *
     * @return list<self>
     */
    public function entries(string $field): array
    {
        $entries = [];
        foreach ($this->object($field) as $entry) {
            if (is_array($entry)) {
                $entries[] = new self(self::keyed($entry));
            }
        }

        return $entries;
    }

    /**
     * @return array<string, mixed>
     */
    private function object(string $field): array
    {
        $value = $this->values[$field] ?? null;

        return is_array($value) ? self::keyed($value) : [];
    }

    /**
     * @param array<mixed> $value
     *
     * @return array<string, mixed>
     */
    private static function keyed(array $value): array
    {
        $keyed = [];
        foreach ($value as $key => $part) {
            $keyed[(string) $key] = $part;
        }

        return $keyed;
    }
}
