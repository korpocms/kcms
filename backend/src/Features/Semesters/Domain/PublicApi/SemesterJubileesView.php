<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * The Semesterjubiläen of a semester that starts on a day YYYY-MM-DD.
 */
final readonly class SemesterJubileesView
{
    /**
     * @param list<JubileeView> $members by semester count, highest first
     */
    public function __construct(
        public string $displayName,
        public string $startsOn,
        public array $members,
    ) {}
}
