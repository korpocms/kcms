<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListInput;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListRule;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListSummary;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListView;
use Kcms\Features\DistributionLists\Domain\PublicApi\StatusRuleInput;
use Kcms\Features\DistributionLists\Domain\PublicApi\StatusRuleView;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListDetails;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListInput;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListInputStatusRulesItem;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListsErrorCode;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListStatusRule;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListSummary;

/**
 * Maps Verteiler and refused changes to the API (ADR 032).
 */
final class DistributionListsModel
{
    private function __construct() {}

    public static function summary(ListSummary $list): DistributionListSummary
    {
        return new DistributionListSummary($list->id, $list->name, $list->description, $list->hidden, $list->memberCount);
    }

    public static function details(ListView $list): DistributionListDetails
    {
        return new DistributionListDetails(
            self::summary($list->summary),
            array_map(static fn (StatusRuleView $rule): DistributionListStatusRule => new DistributionListStatusRule($rule->statusId, $rule->statusName, $rule->rule->value), $list->statusRules),
        );
    }

    public static function input(DistributionListInput $input): ListInput
    {
        return new ListInput($input->name, $input->description, $input->hidden, array_map(
            static fn (DistributionListInputStatusRulesItem $rule): StatusRuleInput => new StatusRuleInput(
                $rule->statusId,
                ListRule::tryFrom($rule->rule) ?? throw new Unrecoverable('the spec allows only the rules of ListRule'),
            ),
            $input->statusRules,
        ));
    }

    public static function unknownList(): Problem
    {
        return Problem::businessError(DistributionListsErrorCode::UnknownList->value, 'No distribution list has this ID.');
    }

    public static function nameEmpty(): Problem
    {
        return Problem::businessError(DistributionListsErrorCode::NameEmpty->value, 'A distribution list needs a name.');
    }

    public static function nameTaken(): Problem
    {
        return Problem::businessError(DistributionListsErrorCode::NameTaken->value, 'Another distribution list has this name.');
    }
}
