<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Kartellverband\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Kartellverband\Domain\PublicApi\ProfileFailure;
use Kcms\Features\Kartellverband\Domain\PublicApi\ProfileUnavailable;
use Kcms\Features\Kartellverband\Presentation\Api\Models\HydrateKvProfileReferenceFailure;
use Kcms\Features\Kartellverband\Presentation\Api\Models\KvProfileReferenceHydrator;

/**
 * v1/kartellverband.profile.get: the KV section of a member's profile.
 */
final readonly class ProfileGetController implements OperationHandler
{
    public function __construct(private KartellverbandFacade $kartellverband) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = KvProfileReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateKvProfileReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $profile = $this->kartellverband->profile($input->memberId);
        if ($profile instanceof ProfileFailure) {
            $problem = match (true) {
                $profile instanceof ProfileDenied => Problem::permissionDenied($profile->principalIsAnonymous),
                $profile instanceof ProfileUnavailable => match ($profile) {
                    ProfileUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(KartellverbandModel::profile($profile));
    }
}
