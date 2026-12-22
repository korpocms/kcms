<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Circulars\Domain\PublicApi\CircularsFacade;
use Kcms\Features\Circulars\Domain\PublicApi\ComposeDenied;
use Kcms\Features\Circulars\Domain\PublicApi\ComposeFailure;
use Kcms\Features\Circulars\Domain\PublicApi\ComposeUnavailable;
use Kcms\Features\Circulars\Presentation\Api\Models\ComposeRequestHydrator;
use Kcms\Features\Circulars\Presentation\Api\Models\HydrateComposeRequestFailure;

/**
 * v1/circulars.compose: what writing a circular needs.
 */
final readonly class ComposeController implements OperationHandler
{
    public function __construct(private CircularsFacade $circulars) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ComposeRequestHydrator::hydrate($body);
        if ($input instanceof HydrateComposeRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $composition = $this->circulars->compose();
        if ($composition instanceof ComposeFailure) {
            $problem = match (true) {
                $composition instanceof ComposeDenied => Problem::permissionDenied($composition->principalIsAnonymous),
                $composition instanceof ComposeUnavailable => match ($composition) {
                    ComposeUnavailable::Failed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(CircularsModel::composition($composition));
    }
}
