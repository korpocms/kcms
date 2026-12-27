<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * A search text for assignments. It matches the position's name as the
 * store compares names, the semester's name in one of its spellings, the
 * Kürzel exactly ignoring case, and the members whose names the domain
 * already matched, since the store does not know member names.
 */
final readonly class AssignmentText
{
    /**
     * @param list<string> $memberRefs the members whose name matches the text
     */
    public function __construct(
        public string $text,
        public array $memberRefs,
        public SemesterText $semester,
    ) {}
}
