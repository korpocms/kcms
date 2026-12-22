<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * A position members can hold in a semester.
 */
final readonly class PositionView
{
    public function __construct(
        public string $id,
        public string $displayName,
        public int $sortOrder,
        public ?string $abbreviation,
        public bool $isCharge,
        public bool $isArchived,
    ) {}
}
