<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Registration\Domain\PublicApi\InvitationOutcome;
use Kcms\Features\Registration\Domain\PublicApi\InvitationProblem;
use Kcms\Features\Registration\Domain\PublicApi\InvitationStatus;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Domain\PublicApi\RequestEntry;
use Kcms\Features\Registration\Domain\PublicApi\RequestsDenied;
use Kcms\Features\Registration\Domain\PublicApi\RequestsFailure;
use Kcms\Features\Registration\Domain\PublicApi\RequestsUnavailable;
use Kcms\Features\Registration\Presentation\Api\Models\AccountInvitation;
use Kcms\Features\Registration\Presentation\Api\Models\RegistrationErrorCode;
use Kcms\Features\Registration\Presentation\Api\Models\RequestEntry as RequestEntryModel;
use Kcms\Features\Registration\Presentation\Api\Models\RequestList;

/**
 * Maps registration requests and refused requests or decisions to the
 * API (ADR 032).
 */
final class RequestsModel
{
    private function __construct() {}

    /**
     * The open or the archived requests, or the problem that answers why
     * they cannot be read.
     */
    public static function list(RegistrationFacade $registration, bool $archived = false): Problem|RequestList
    {
        $requests = $registration->requests($archived);
        if ($requests instanceof RequestsFailure) {
            return match (true) {
                $requests instanceof RequestsDenied => Problem::permissionDenied($requests->principalIsAnonymous),
                $requests instanceof RequestsUnavailable => match ($requests) {
                    RequestsUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };
        }

        return new RequestList(array_map(
            static fn (RequestEntry $request): RequestEntryModel => new RequestEntryModel($request->id, $request->email, $request->firstName, $request->lastName, $request->birthday, $request->submittedAt, $request->archivedAt),
            $requests,
        ));
    }

    /**
     * The invitation of a new account, in the shape of
     * v1/access.users.sendInvitation.
     */
    public static function invitation(InvitationOutcome $outcome): AccountInvitation
    {
        return new AccountInvitation(
            match ($outcome->status) {
                InvitationStatus::Sent => 'sent',
                InvitationStatus::Failed => 'failed',
                InvitationStatus::Unavailable => 'unavailable',
            },
            null === $outcome->problem ? null : self::invitationProblem($outcome->problem),
            $outcome->link,
            $outcome->expiresAt?->setTimezone(new \DateTimeZone('UTC'))->format(\DateTimeInterface::ATOM),
        );
    }

    public static function invitationProblem(InvitationProblem $problem): string
    {
        return match ($problem) {
            InvitationProblem::MainAddressMissing => 'mainAddressMissing',
            InvitationProblem::MailNotConfigured => 'mailNotConfigured',
            InvitationProblem::NotDelivered => 'notDelivered',
            InvitationProblem::NotIssued => 'notIssued',
        };
    }

    public static function invalidRequest(): Problem
    {
        return Problem::businessError(RegistrationErrorCode::InvalidRequest->value, 'The e-mail address, a name, or the birthday is invalid.');
    }

    public static function unknownRequest(): Problem
    {
        return Problem::businessError(RegistrationErrorCode::UnknownRequest->value, 'No pending registration request has this ID.');
    }

    public static function emailTaken(): Problem
    {
        return Problem::businessError(RegistrationErrorCode::EmailTaken->value, 'An account with this e-mail address exists already.');
    }

    public static function creationRefused(): Problem
    {
        return Problem::businessError(RegistrationErrorCode::CreationRefused->value, 'The account or the member could not be created.');
    }

    public static function memberHasAccount(): Problem
    {
        return Problem::businessError(RegistrationErrorCode::MemberHasAccount->value, 'The member has an account already.');
    }

    public static function statusRequired(): Problem
    {
        return Problem::businessError(RegistrationErrorCode::StatusRequired->value, 'A new member needs a status.');
    }
}
