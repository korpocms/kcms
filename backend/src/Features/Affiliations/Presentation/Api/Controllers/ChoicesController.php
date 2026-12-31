<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsFacade;
use Kcms\Features\Affiliations\Domain\PublicApi\ChoicesDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\ChoicesFailure;
use Kcms\Features\Affiliations\Domain\PublicApi\ChoicesUnavailable;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationsChoices;
use Kcms\Features\Affiliations\Presentation\Api\Models\ChoicesRequestHydrator;
use Kcms\Features\Affiliations\Presentation\Api\Models\HydrateChoicesRequestFailure;

/**
 * v1/affiliations.choices: the organizations a member can belong to.
 */
final readonly class ChoicesController implements OperationHandler
{
    public function __construct(private AffiliationsFacade $affiliations) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ChoicesRequestHydrator::hydrate($body);
        if ($input instanceof HydrateChoicesRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $choices = $this->affiliations->choices();
        if ($choices instanceof ChoicesFailure) {
            $problem = match (true) {
                $choices instanceof ChoicesDenied => Problem::permissionDenied($choices->principalIsAnonymous),
                $choices instanceof ChoicesUnavailable => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(new AffiliationsChoices(array_map(AffiliationsModel::organization(...), $choices)));
    }
}
