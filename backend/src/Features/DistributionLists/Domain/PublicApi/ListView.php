<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * A Verteiler with its rules and the current members on it.
 */
final readonly class ListView
{
    /**
     * @param list<StatusRuleView>    $statusRules   every status in the configured order
     * @param list<PositionRuleView>  $positionRules only positions with a rule, in the configured order
     * @param list<PositionChoice>    $positions     those a rule can be set for: the active ones,
     *                                               and archived ones that have a rule
     * @param list<ListMemberView>    $members       by last and first name
     * @param list<ListCandidateView> $candidates    who can be added by hand, by last and first name;
     *                                               empty for who may not add them
     */
    public function __construct(
        public ListSummary $summary,
        public array $statusRules,
        public array $positionRules,
        public array $positions,
        public array $members,
        public array $candidates,
    ) {}
}
