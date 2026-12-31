<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * The fields and rules of a Verteiler to save. A status without a rule
 * gets "Nie", a position without one adds nobody.
 */
final readonly class ListInput
{
    /**
     * @param bool                    $hidden        whether it is missing from the members' profiles
     * @param list<StatusRuleInput>   $statusRules
     * @param list<PositionRuleInput> $positionRules
     */
    public function __construct(
        public string $name,
        public ?string $description,
        public bool $hidden,
        public array $statusRules,
        public array $positionRules,
    ) {}
}
