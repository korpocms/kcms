<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Domain\PublicApi\NameFailure;
use Kcms\Features\Association\Presentation\Api\Models\AssociationName;
use Kcms\Features\Association\Presentation\Api\Models\HydrateNameGetRequestFailure;
use Kcms\Features\Association\Presentation\Api\Models\NameGetRequestHydrator;

/**
 * v1/association.name.get: reports the public name of the association.
 */
final readonly class NameGetController implements OperationHandler
{
    public function __construct(private AssociationFacade $association) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = NameGetRequestHydrator::hydrate($body);
        if ($input instanceof HydrateNameGetRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $name = $this->association->name();
        if ($name instanceof NameFailure) {
            $problem = match ($name) {
                NameFailure::DatabaseFailed => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(new AssociationName($name->name));
    }
}
