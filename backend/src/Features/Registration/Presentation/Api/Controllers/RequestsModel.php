<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\HttpProblem;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationProblem;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationRejected;
use Kcms\Features\Registration\Domain\PublicApi\RequestEntry;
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

    public static function list(RegistrationFacade $registration, bool $archived = false): RequestList
    {
        return new RequestList(array_map(
            static fn (RequestEntry $request): RequestEntryModel => new RequestEntryModel($request->id, $request->email, $request->firstName, $request->lastName, $request->birthday, $request->submittedAt, $request->archivedAt),
            $registration->requests($archived),
        ));
    }

    public static function problem(RegistrationRejected $rejected): HttpProblem
    {
        $code = match ($rejected->problem) {
            RegistrationProblem::InvalidData => RegistrationErrorCode::InvalidRequest,
            RegistrationProblem::UnknownRequest => RegistrationErrorCode::UnknownRequest,
            RegistrationProblem::EmailTaken => RegistrationErrorCode::EmailTaken,
            RegistrationProblem::CreationRefused => RegistrationErrorCode::CreationRefused,
            RegistrationProblem::MemberHasAccount => RegistrationErrorCode::MemberHasAccount,
        };

        return new HttpProblem(Problem::businessError($code->value, $rejected->getMessage()), $rejected);
    }
}
