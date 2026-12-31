<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListCandidateView;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListInput;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListMemberView;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListRule;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListsProfileView;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListSummary;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListView;
use Kcms\Features\DistributionLists\Domain\PublicApi\PositionChoice;
use Kcms\Features\DistributionLists\Domain\PublicApi\PositionRuleInput;
use Kcms\Features\DistributionLists\Domain\PublicApi\PositionRuleView;
use Kcms\Features\DistributionLists\Domain\PublicApi\ProfileListView;
use Kcms\Features\DistributionLists\Domain\PublicApi\StatusRuleInput;
use Kcms\Features\DistributionLists\Domain\PublicApi\StatusRuleView;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListCandidate;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListDetails;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListInput;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListInputPositionRulesItem;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListInputStatusRulesItem;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListMember;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListPosition;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListPositionRule;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListsErrorCode;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListsProfile;
use Kcms\Features\DistributionLists\Presentation\Api\Models\DistributionListsProfileEntry;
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
            array_map(static fn (PositionRuleView $rule): DistributionListPositionRule => new DistributionListPositionRule($rule->positionId, $rule->positionName, $rule->rule->value), $list->positionRules),
            array_map(static fn (PositionChoice $position): DistributionListPosition => new DistributionListPosition($position->id, $position->name), $list->positions),
            array_map(static fn (ListMemberView $member): DistributionListMember => new DistributionListMember($member->memberRef, $member->name, $member->statusName, $member->reason->value, $member->subjectName), $list->members),
            array_map(static fn (ListCandidateView $member): DistributionListCandidate => new DistributionListCandidate($member->memberRef, $member->name, $member->statusName), $list->candidates),
        );
    }

    public static function input(DistributionListInput $input): ListInput
    {
        return new ListInput(
            $input->name,
            $input->description,
            $input->hidden,
            array_map(static fn (DistributionListInputStatusRulesItem $rule): StatusRuleInput => new StatusRuleInput($rule->statusId, self::rule($rule->rule)), $input->statusRules),
            array_map(static fn (DistributionListInputPositionRulesItem $rule): PositionRuleInput => new PositionRuleInput($rule->positionId, self::rule($rule->rule)), $input->positionRules),
        );
    }

    public static function profile(ListsProfileView $profile): DistributionListsProfile
    {
        return new DistributionListsProfile(
            $profile->isOwn,
            $profile->canEdit,
            array_map(static fn (ProfileListView $list): DistributionListsProfileEntry => new DistributionListsProfileEntry($list->id, $list->name, $list->description, $list->isOnList, $list->control->value, $list->reason->value), $profile->lists),
        );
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

    public static function unknownMember(): Problem
    {
        return Problem::businessError(DistributionListsErrorCode::UnknownMember->value, 'No member has this ID.');
    }

    public static function choiceNotAllowed(): Problem
    {
        return Problem::businessError(DistributionListsErrorCode::ChoiceNotAllowed->value, 'The member cannot join or leave this distribution list.');
    }

    public static function entryNotAllowed(): Problem
    {
        return Problem::businessError(DistributionListsErrorCode::EntryNotAllowed->value, 'The rule of the member does not allow adding or removing them by hand.');
    }

    public static function formerMember(): Problem
    {
        return Problem::businessError(DistributionListsErrorCode::FormerMember->value, 'The member left or died.');
    }

    private static function rule(string $rule): ListRule
    {
        return ListRule::tryFrom($rule) ?? throw new Unrecoverable('the spec allows only the rules of ListRule');
    }
}
