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
use Kcms\Features\Registration\Presentation\Api\Models\HydrateRequestDecisionFailure;
use Kcms\Features\Registration\Presentation\Api\Models\RequestDecisionHydrator;

/**
 * v1/registration.requests.restore: opens an archived request again.
 */
final readonly class RequestsRestoreController implements OperationHandler
{
    public function __construct(private RegistrationFacade $registration) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $decision = RequestDecisionHydrator::hydrate($body);
        if ($decision instanceof HydrateRequestDecisionFailure) {
            return Problem::fromViolations($decision->violations)->toResponse();
        }

        try {
            $this->registration->restore($decision->id);
        } catch (RegistrationRejected $rejected) {
            // Transitional (ADR 037): Registration is migrated in a later slice.
            return RequestsModel::problem($rejected)->toResponse();
        }

        return Response::model(RequestsModel::list($this->registration));
    }
}
