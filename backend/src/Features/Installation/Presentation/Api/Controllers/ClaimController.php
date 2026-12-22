<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Installation\Domain\PublicApi\ClaimFailure;
use Kcms\Features\Installation\Domain\PublicApi\ClaimRefused;
use Kcms\Features\Installation\Domain\PublicApi\ClaimThrottled;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFacade;
use Kcms\Features\Installation\Presentation\Api\Models\ClaimRequestHydrator;
use Kcms\Features\Installation\Presentation\Api\Models\HydrateClaimRequestFailure;

/**
 * v1/installation.claim: sets the claim cookie for the correct setup code.
 */
final readonly class ClaimController implements OperationHandler
{
    public function __construct(private InstallationFacade $installation) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ClaimRequestHydrator::hydrate($body);
        if ($input instanceof HydrateClaimRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $claimed = $this->installation->claim($input->code);
        if ($claimed instanceof ClaimFailure) {
            $problem = match (true) {
                $claimed instanceof ClaimThrottled => Problem::tooManyRequests($claimed->retryAfterSeconds),
                $claimed instanceof ClaimRefused => match ($claimed) {
                    ClaimRefused::WrongCode => FailureProblem::wrongCode(),
                    ClaimRefused::SetupFinished => FailureProblem::setupFinished(),
                    ClaimRefused::StorageFailed, ClaimRefused::RandomnessFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(StatusModel::of($claimed->status))->withCookie(ClaimCookie::carrying($claimed->claimToken));
    }
}
