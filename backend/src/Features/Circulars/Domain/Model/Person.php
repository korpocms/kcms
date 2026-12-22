<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Model;

/**
 * A member named in the result of a circular, never with an address.
 */
final readonly class Person
{
    public function __construct(
        public string $id,
        public string $name,
    ) {}
}
