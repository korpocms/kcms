<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * A position members can hold in a semester, such as Senior. A Charge is
 * discharged by the Convent and its abbreviation is written behind its
 * holders' names; any other position is an Amt. An archived position
 * is no longer assigned, but what it was assigned stays.
 */
final readonly class Position
{
    public function __construct(
        public string $id,
        public string $displayName,
        public int $sortOrder,
        public ?string $abbreviation,
        public bool $isCharge,
        public bool $isArchived = false,
    ) {}
}
