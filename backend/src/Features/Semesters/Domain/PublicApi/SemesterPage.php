<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * One page of the semesters a search found, and how many it found.
 */
final readonly class SemesterPage
{
    /**
     * @param list<SemesterHit> $semesters
     */
    public function __construct(
        public array $semesters,
        public int $total,
    ) {}
}
