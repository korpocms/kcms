<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\ChoicesDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\ChoicesFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\ChoicesUnavailable;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChoicesRequestHydrator;
use Kcms\Features\Chargieren\Presentation\Api\Models\HydrateChoicesRequestFailure;

/**
 * v1/chargieren.choices: the hosts and members to choose from.
 */
final readonly class ChargierenChoicesController implements OperationHandler
{
    public function __construct(private ChargierenFacade $chargieren) {}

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

        $result = $this->chargieren->choices();
        if ($result instanceof ChoicesFailure) {
            $problem = match (true) {
                $result instanceof ChoicesDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof ChoicesUnavailable => match ($result) {
                    ChoicesUnavailable::HostsUnavailable,
                    ChoicesUnavailable::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(ChargierenModel::choices($result));
    }
}
