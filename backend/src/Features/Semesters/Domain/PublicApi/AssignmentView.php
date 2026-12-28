<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * A member holds a position. The name is empty if the member is gone.
 * Only a Charge is ever discharged, null while the Convent has not
 * decided; canDischarge says whether the caller may change that.
 */
final readonly class AssignmentView
{
    public function __construct(
        public string $positionId,
        public string $memberId,
        public string $memberName,
        public ?bool $isDischarged,
        public bool $canDischarge,
    ) {}
}
