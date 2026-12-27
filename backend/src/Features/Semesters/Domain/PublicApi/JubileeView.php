<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * A member who completes a round number of semesters in a semester.
 */
final readonly class JubileeView
{
    public function __construct(
        public string $memberId,
        public string $name,
        public int $semesterCount,
    ) {}
}
