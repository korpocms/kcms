<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

/**
 * The index, or one of its packages, lacks required fields.
 */
final readonly class IndexFieldsMalformed implements ParseIndexFailure
{
    /**
     * @param null|int     $package the position of the package, null for the index itself
     * @param list<string> $missing
     */
    public function __construct(
        public ?int $package,
        public array $missing,
    ) {}
}
