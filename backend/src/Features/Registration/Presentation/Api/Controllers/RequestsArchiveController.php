<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Registration\Domain\PublicApi\ArchiveDenied;
use Kcms\Features\Registration\Domain\PublicApi\ArchiveFailure;
use Kcms\Features\Registration\Domain\PublicApi\ArchiveRefused;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Presentation\Api\Models\HydrateRequestDecisionFailure;
use Kcms\Features\Registration\Presentation\Api\Models\RequestDecisionHydrator;

/**
 * v1/registration.requests.archive: puts a request aside.
 */
final readonly class RequestsArchiveController implements OperationHandler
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

        $refused = $this->registration->archive($decision->id);
        if ($refused instanceof ArchiveFailure) {
            $problem = match (true) {
                $refused instanceof ArchiveDenied => Problem::permissionDenied($refused->principalIsAnonymous),
                $refused instanceof ArchiveRefused => match ($refused) {
                    ArchiveRefused::UnknownRequest => RequestsModel::unknownRequest(),
                    ArchiveRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }
        $list = RequestsModel::list($this->registration);

        return $list instanceof Problem ? $list->toResponse() : Response::model($list);
    }
}
