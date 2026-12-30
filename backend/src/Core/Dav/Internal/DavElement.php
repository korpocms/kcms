<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\Internal;

/**
 * An element of the filter of a query. Names are in Clark notation, those
 * of attributes without a namespace are plain.
 */
final readonly class DavElement
{
    /**
     * @param array<string, string> $attributes by name
     * @param list<self>            $children
     */
    public function __construct(public string $name, public array $attributes = [], public array $children = []) {}
}
