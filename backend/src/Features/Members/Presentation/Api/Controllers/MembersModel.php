<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\HttpProblem;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Members\Domain\PublicApi\FieldGroupView;
use Kcms\Features\Members\Domain\PublicApi\FieldView;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MemberProfile as MemberProfileView;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
use Kcms\Features\Members\Domain\PublicApi\MembersProblem;
use Kcms\Features\Members\Domain\PublicApi\StatusChangeView;
use Kcms\Features\Members\Domain\PublicApi\StatusView;
use Kcms\Features\Members\Presentation\Api\Models\Member;
use Kcms\Features\Members\Presentation\Api\Models\MemberField;
use Kcms\Features\Members\Presentation\Api\Models\MemberFieldGroup;
use Kcms\Features\Members\Presentation\Api\Models\MemberFieldLink;
use Kcms\Features\Members\Presentation\Api\Models\MemberProfile;
use Kcms\Features\Members\Presentation\Api\Models\MembersErrorCode;
use Kcms\Features\Members\Presentation\Api\Models\Status;
use Kcms\Features\Members\Presentation\Api\Models\StatusChange;

/**
 * Maps members, statuses, and refused changes to the API (ADR 032).
 */
final class MembersModel
{
    private function __construct() {}

    public static function member(MemberDetails $member): Member
    {
        return new Member(
            $member->id,
            $member->firstName,
            $member->lastName,
            array_map(static fn (StatusChangeView $change): StatusChange => new StatusChange($change->id, $change->statusId, $change->since), $member->statusChanges),
            $member->accountId,
            $member->canManageStatusChanges,
            $member->leftAt,
            $member->diedAt,
        );
    }

    public static function profile(MemberProfileView $profile): MemberProfile
    {
        return new MemberProfile($profile->id, $profile->name, $profile->status, $profile->isOwn);
    }

    public static function status(StatusView $status): Status
    {
        return new Status($status->id, $status->displayName, $status->sortOrder, $status->isMember);
    }

    public static function fieldGroup(FieldGroupView $group): MemberFieldGroup
    {
        return new MemberFieldGroup(
            $group->key,
            $group->title,
            array_map(
                static fn (FieldView $field): MemberField => new MemberField($field->key, $field->label, $field->type, $field->required, $field->maxLength, $field->pattern, $field->hint, $field->value),
                $group->fields,
            ),
            array_map(static fn (array $link): MemberFieldLink => new MemberFieldLink($link['label'], $link['url']), $group->links),
        );
    }

    public static function problem(MembersFailed $failed): HttpProblem
    {
        $code = match ($failed->problem) {
            MembersProblem::UnknownMember => MembersErrorCode::UnknownMember,
            MembersProblem::UnknownStatus => MembersErrorCode::UnknownStatus,
            MembersProblem::StatusInUse => MembersErrorCode::StatusInUse,
            MembersProblem::UnknownFieldGroup => MembersErrorCode::UnknownFieldGroup,
            MembersProblem::FieldsRejected => MembersErrorCode::FieldsRejected,
            MembersProblem::UnknownAccount => MembersErrorCode::UnknownAccount,
            MembersProblem::AccountLinked => MembersErrorCode::AccountLinked,
            MembersProblem::UnknownStatusChange => MembersErrorCode::UnknownStatusChange,
            MembersProblem::StatusChangeDateTaken => MembersErrorCode::StatusChangeDateTaken,
            MembersProblem::NoOwnMember => MembersErrorCode::NoOwnMember,
        };

        return new HttpProblem(Problem::businessError($code->value, $failed->getMessage()), $failed);
    }
}
