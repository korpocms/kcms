<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Model;

/**
 * A member's membership in another association. The member and the
 * organization are references to the features that own them; a member has
 * at most one affiliation per organization. endedIn is the semester it ended
 * in, or null while it lasts.
 */
final readonly class Affiliation
{
    public const int MAX_STEPS = 50;

    /** @var list<Step> by semester; those of the same semester in the order given */
    public array $steps;

    /**
     * @param list<Step> $steps   none if only the membership itself is known
     * @param ?Semester  $endedIn the semester it ended in, or null while it lasts
     */
    public function __construct(
        public string $id,
        public string $memberId,
        public string $organizationId,
        array $steps = [],
        public ?Semester $endedIn = null,
    ) {
        usort($steps, static fn (Step $a, Step $b): int => $a->semester->isAfter($b->semester) <=> $b->semester->isAfter($a->semester));
        $this->steps = $steps;
    }

    /**
     * Whether a step lies after the end; one in the same semester does not.
     */
    public function hasStepAfterEnd(): bool
    {
        $endedIn = $this->endedIn;

        return null !== $endedIn && array_any($this->steps, static fn (Step $step): bool => $step->semester->isAfter($endedIn));
    }
}
