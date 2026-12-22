<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Domain\PublicApi\RestoreDenied;
use Kcms\Features\Registration\Domain\PublicApi\RestoreFailure;
use Kcms\Features\Registration\Domain\PublicApi\RestoreRefused;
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

        $refused = $this->registration->restore($decision->id);
        if ($refused instanceof RestoreFailure) {
            $problem = match (true) {
                $refused instanceof RestoreDenied => Problem::permissionDenied($refused->principalIsAnonymous),
                $refused instanceof RestoreRefused => match ($refused) {
                    RestoreRefused::UnknownRequest => RequestsModel::unknownRequest(),
                    RestoreRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }
        $list = RequestsModel::list($this->registration);

        return $list instanceof Problem ? $list->toResponse() : Response::model($list);
    }
}
