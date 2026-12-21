<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFacade;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFailed;
use Kcms\Features\Installation\Domain\PublicApi\SetupCodeThrottled;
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

        try {
            $claimed = $this->installation->claim($input->code);
        } catch (SetupCodeThrottled $throttled) {
            // Transitional (ADR 037): Installation is migrated in a later slice.
            return Problem::tooManyRequests($throttled->retryAfterSeconds)->toResponse();
        } catch (InstallationFailed $failed) {
            // Transitional (ADR 037): Installation is migrated in a later slice.
            return FailureProblem::of($failed)->toResponse();
        }

        return Response::model(StatusModel::of($claimed->status))->withCookie(ClaimCookie::carrying($claimed->claimToken));
    }
}
