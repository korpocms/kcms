<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ContactInput;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\NotfallkontakteFacade;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\SaveContactsDenied;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\SaveContactsFailure;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\SaveContactsRefused;
use Kcms\Features\Notfallkontakte\Presentation\Api\Models\HydrateNotfallkontakteProfileInputFailure;
use Kcms\Features\Notfallkontakte\Presentation\Api\Models\NotfallkontakteProfileInputContactsItem;
use Kcms\Features\Notfallkontakte\Presentation\Api\Models\NotfallkontakteProfileInputHydrator;

/**
 * v1/notfallkontakte.contacts.save: replaces the emergency contacts of a
 * member.
 */
final readonly class ContactsSaveController implements OperationHandler
{
    public function __construct(private NotfallkontakteFacade $notfallkontakte) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = NotfallkontakteProfileInputHydrator::hydrate($body);
        if ($input instanceof HydrateNotfallkontakteProfileInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $profile = $this->notfallkontakte->saveContacts($input->memberId, array_map(
            static fn (NotfallkontakteProfileInputContactsItem $contact): ContactInput => new ContactInput($contact->id, $contact->name, $contact->phone, $contact->email, $contact->comment),
            $input->contacts,
        ));
        if ($profile instanceof SaveContactsFailure) {
            $problem = match (true) {
                $profile instanceof SaveContactsDenied => Problem::permissionDenied($profile->principalIsAnonymous),
                $profile instanceof SaveContactsRefused => match ($profile) {
                    SaveContactsRefused::UnknownMember => NotfallkontakteModel::unknownMember(),
                    SaveContactsRefused::TooManyContacts => NotfallkontakteModel::tooManyContacts(),
                    SaveContactsRefused::NameMissing => NotfallkontakteModel::nameMissing(),
                    SaveContactsRefused::TooLong => NotfallkontakteModel::tooLong(),
                    SaveContactsRefused::EmailMalformed => NotfallkontakteModel::emailMalformed(),
                    SaveContactsRefused::UnknownContact => NotfallkontakteModel::unknownContact(),
                    SaveContactsRefused::RandomnessFailed, SaveContactsRefused::DatabaseFailed, SaveContactsRefused::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(NotfallkontakteModel::profile($profile));
    }
}
