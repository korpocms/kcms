<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationRejected;
use Kcms\Features\Registration\Presentation\Api\Models\HydrateRequestCreationFailure;
use Kcms\Features\Registration\Presentation\Api\Models\RequestCreationHydrator;

/**
 * v1/registration.requests.create: creates an account and a member from a request.
 */
final readonly class RequestsCreateController implements OperationHandler
{
    public function __construct(private RegistrationFacade $registration) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $decision = RequestCreationHydrator::hydrate($body);
        if ($decision instanceof HydrateRequestCreationFailure) {
            return Problem::fromViolations($decision->violations)->toResponse();
        }

        try {
            $this->registration->create($decision->id, $decision->memberId);
        } catch (RegistrationRejected $rejected) {
            // Transitional (ADR 037): Registration is migrated in a later slice.
            return RequestsModel::problem($rejected)->toResponse();
        }

        return Response::model(RequestsModel::list($this->registration));
    }
}
