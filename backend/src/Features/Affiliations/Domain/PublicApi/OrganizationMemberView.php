<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

/**
 * A member who belongs, or belonged, to an organization.
 */
final readonly class OrganizationMemberView
{
    /**
     * @param list<StepView> $steps   by semester
     * @param ?string        $endedIn the semester the membership ended in, such as 2014W, or null while it lasts
     */
    public function __construct(
        public string $memberId,
        public string $name,
        public array $steps,
        public ?string $endedIn,
    ) {}
}
