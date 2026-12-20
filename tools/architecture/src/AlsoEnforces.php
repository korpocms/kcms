<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture;

/**
 * Lists the matrix rules that an architecture rule enforces besides its
 * own matrix ID, for example because they follow from the allow-list.
 */
#[\Attribute(\Attribute::TARGET_CLASS)]
final readonly class AlsoEnforces
{
    /**
     * @var list<string>
     */
    public array $matrixIds;

    public function __construct(string ...$matrixIds)
    {
        $this->matrixIds = array_values($matrixIds);
    }

    /**
     * The matrix IDs a rule class lists with this attribute.
     *
     * @param class-string $class
     *
     * @return list<string>
     */
    public static function of(string $class): array
    {
        $ids = [];
        foreach (new \ReflectionClass($class)->getAttributes(self::class) as $attribute) {
            array_push($ids, ...$attribute->newInstance()->matrixIds);
        }

        return $ids;
    }
}
