<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * A position members can hold in a semester, such as Senior.
 */
final readonly class Position
{
    public function __construct(
        public string $id,
        public string $displayName,
        public int $sortOrder,
    ) {}
}
