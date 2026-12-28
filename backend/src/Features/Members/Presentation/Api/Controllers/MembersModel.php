<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Members\Domain\PublicApi\AddressView;
use Kcms\Features\Members\Domain\PublicApi\FieldGroupView;
use Kcms\Features\Members\Domain\PublicApi\FieldValueRefused;
use Kcms\Features\Members\Domain\PublicApi\FieldValueRejection;
use Kcms\Features\Members\Domain\PublicApi\FieldView;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MemberProfile as MemberProfileView;
use Kcms\Features\Members\Domain\PublicApi\StatusChangeView;
use Kcms\Features\Members\Domain\PublicApi\StatusHistoryEntry as StatusHistoryEntryView;
use Kcms\Features\Members\Domain\PublicApi\StatusView;
use Kcms\Features\Members\Presentation\Api\Models\Address;
use Kcms\Features\Members\Presentation\Api\Models\Member;
use Kcms\Features\Members\Presentation\Api\Models\MemberField;
use Kcms\Features\Members\Presentation\Api\Models\MemberFieldGroup;
use Kcms\Features\Members\Presentation\Api\Models\MemberFieldLink;
use Kcms\Features\Members\Presentation\Api\Models\MemberProfile;
use Kcms\Features\Members\Presentation\Api\Models\MembersErrorCode;
use Kcms\Features\Members\Presentation\Api\Models\Status;
use Kcms\Features\Members\Presentation\Api\Models\StatusChange;
use Kcms\Features\Members\Presentation\Api\Models\StatusHistoryEntry;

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
        return new MemberProfile(
            $profile->id,
            $profile->name,
            $profile->status,
            $profile->isOwn,
            $profile->nickname,
            $profile->birthDate,
            $profile->birthPlace,
            $profile->vita,
            $profile->email,
            $profile->mobile,
            $profile->phone,
            array_map(
                static fn (AddressView $address): Address => new Address($address->label, $address->supplement, $address->street, $address->houseNumber, $address->postcode, $address->city, $address->region, $address->country, $address->latitude, $address->longitude),
                $profile->addresses,
            ),
            array_map(static fn (StatusHistoryEntryView $entry): StatusHistoryEntry => new StatusHistoryEntry($entry->statusName, $entry->since), $profile->statusHistory),
            $profile->hasPhoto,
            $profile->canEdit,
            $profile->isAdministrator,
        );
    }

    /**
     * The address of the API as one of the domain's.
     */
    public static function addressView(Address $address): AddressView
    {
        return new AddressView($address->label, $address->supplement, $address->street, $address->houseNumber, $address->postcode, $address->city, $address->region, $address->country, $address->latitude, $address->longitude);
    }

    /**
     * The business error of a refused value of the profile data.
     */
    public static function profileRejected(MembersErrorCode $code): Problem
    {
        return Problem::businessError($code->value, 'A value of the profile data was refused.');
    }

    public static function status(StatusView $status): Status
    {
        return new Status($status->id, $status->displayName, $status->sortOrder);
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

    public static function unknownMember(): Problem
    {
        return Problem::businessError(MembersErrorCode::UnknownMember->value, 'No member has this ID.');
    }

    public static function unknownStatus(): Problem
    {
        return Problem::businessError(MembersErrorCode::UnknownStatus->value, 'No status has this ID.');
    }

    public static function statusRequired(): Problem
    {
        return Problem::businessError(MembersErrorCode::StatusRequired->value, 'A new member needs a status.');
    }

    public static function lastStatusChange(): Problem
    {
        return Problem::businessError(MembersErrorCode::LastStatusChange->value, 'A member keeps at least one status change.');
    }

    public static function statusInUse(): Problem
    {
        return Problem::businessError(MembersErrorCode::StatusInUse->value, 'A status change uses this status.');
    }

    public static function unknownFieldGroup(): Problem
    {
        return Problem::businessError(MembersErrorCode::UnknownFieldGroup->value, 'No field group has this key.');
    }

    /**
     * The detail is the one the field declares for the rejection.
     */
    public static function fieldValueRefused(FieldValueRefused $refused): Problem
    {
        return Problem::businessError(MembersErrorCode::FieldsRejected->value, match ($refused->reason) {
            FieldValueRejection::Malformed => $refused->field->malformedDetail,
            FieldValueRejection::Taken => $refused->field->takenDetail ?? 'Another member has this value.',
        });
    }

    public static function unknownAccount(): Problem
    {
        return Problem::businessError(MembersErrorCode::UnknownAccount->value, 'No account has this ID.');
    }

    public static function accountNeedsMember(): Problem
    {
        return Problem::businessError(MembersErrorCode::AccountNeedsMember->value, 'Only administrators may use the CMS without a member.');
    }

    public static function accountLinked(): Problem
    {
        return Problem::businessError(MembersErrorCode::AccountLinked->value, 'The account is linked to another member.');
    }

    public static function unknownStatusChange(): Problem
    {
        return Problem::businessError(MembersErrorCode::UnknownStatusChange->value, 'The member has no status change with this ID.');
    }

    public static function statusChangeDateTaken(): Problem
    {
        return Problem::businessError(MembersErrorCode::StatusChangeDateTaken->value, 'The member has another status change on this date.');
    }

    public static function noOwnMember(): Problem
    {
        return Problem::businessError(MembersErrorCode::NoOwnMember->value, 'No member is linked to this account.');
    }
}
