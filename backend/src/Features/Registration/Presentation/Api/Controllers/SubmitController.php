<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Domain\PublicApi\SubmitDenied;
use Kcms\Features\Registration\Domain\PublicApi\SubmitFailure;
use Kcms\Features\Registration\Domain\PublicApi\SubmitRefused;
use Kcms\Features\Registration\Presentation\Api\Models\HydrateRequestDraftFailure;
use Kcms\Features\Registration\Presentation\Api\Models\RequestDraftHydrator;
use Kcms\Features\Registration\Presentation\Api\Models\SubmitResponse;

/**
 * v1/registration.submit: stores a registration request.
 */
final readonly class SubmitController implements OperationHandler
{
    public function __construct(private RegistrationFacade $registration) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $draft = RequestDraftHydrator::hydrate($body);
        if ($draft instanceof HydrateRequestDraftFailure) {
            return Problem::fromViolations($draft->violations)->toResponse();
        }

        $refused = $this->registration->submit($draft->email, $draft->firstName, $draft->lastName, $draft->birthday, $draft->website);
        if ($refused instanceof SubmitFailure) {
            $problem = match (true) {
                $refused instanceof SubmitDenied => Problem::permissionDenied($refused->principalIsAnonymous),
                $refused instanceof SubmitRefused => match ($refused) {
                    SubmitRefused::InvalidData => RequestsModel::invalidRequest(),
                    SubmitRefused::RandomnessFailed,
                    SubmitRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new SubmitResponse());
    }
}
