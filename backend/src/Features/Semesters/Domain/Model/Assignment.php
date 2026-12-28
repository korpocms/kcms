<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * A member holds a position in a semester. The member is a reference to
 * the feature that owns members, without a foreign key. Only a Charge is
 * ever discharged; isDischarged is null while the Convent has not decided.
 */
final readonly class Assignment
{
    public function __construct(
        public string $positionId,
        public string $memberId,
        public ?bool $isDischarged = null,
    ) {}
}
