<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ContactsProfileView;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ContactView;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ProfileFailure;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ProfileUnavailable;
use Kcms\Features\Notfallkontakte\Presentation\Api\Models\EmergencyContact;
use Kcms\Features\Notfallkontakte\Presentation\Api\Models\NotfallkontakteErrorCode;
use Kcms\Features\Notfallkontakte\Presentation\Api\Models\NotfallkontakteProfile;

/**
 * Maps emergency contacts sections and refused contacts to the API
 * (ADR 032).
 */
final class NotfallkontakteModel
{
    private function __construct() {}

    public static function profile(ContactsProfileView $profile): NotfallkontakteProfile
    {
        return new NotfallkontakteProfile(
            array_map(static fn (ContactView $contact): EmergencyContact => new EmergencyContact($contact->id, $contact->name, $contact->phone, $contact->email, $contact->comment), $profile->contacts),
            $profile->canEdit,
        );
    }

    public static function profileFailure(ProfileFailure $failure): Problem
    {
        return match (true) {
            $failure instanceof ProfileDenied => Problem::permissionDenied($failure->principalIsAnonymous),
            $failure instanceof ProfileRefused => match ($failure) {
                ProfileRefused::UnknownMember => self::unknownMember(),
            },
            $failure instanceof ProfileUnavailable => match ($failure) {
                ProfileUnavailable::DatabaseFailed, ProfileUnavailable::MembersUnavailable => Problem::internalError(),
            },
        };
    }

    public static function unknownMember(): Problem
    {
        return Problem::businessError(NotfallkontakteErrorCode::UnknownMember->value, 'No member has this ID.');
    }

    public static function tooManyContacts(): Problem
    {
        return Problem::businessError(NotfallkontakteErrorCode::TooManyContacts->value, 'A member has at most 20 emergency contacts.');
    }

    public static function nameMissing(): Problem
    {
        return Problem::businessError(NotfallkontakteErrorCode::NameMissing->value, 'Every emergency contact needs a name.');
    }

    public static function tooLong(): Problem
    {
        return Problem::businessError(NotfallkontakteErrorCode::TooLong->value, 'A name has at most 200 characters, a phone number 50, an e-mail address 254, and a comment 500.');
    }

    public static function emailMalformed(): Problem
    {
        return Problem::businessError(NotfallkontakteErrorCode::EmailMalformed->value, 'An e-mail address is not valid.');
    }

    public static function unknownContact(): Problem
    {
        return Problem::businessError(NotfallkontakteErrorCode::UnknownContact->value, 'A contact ID is not one of the member\'s contacts, or is given twice.');
    }
}
