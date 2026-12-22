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
use Kcms\Features\Kartellverband\Domain\PublicApi\SetKvNumberDenied;
use Kcms\Features\Kartellverband\Domain\PublicApi\SetKvNumberFailure;
use Kcms\Features\Kartellverband\Domain\PublicApi\SetKvNumberRefused;
use Kcms\Features\Kartellverband\Presentation\Api\Models\HydrateKvProfileInputFailure;
use Kcms\Features\Kartellverband\Presentation\Api\Models\KvProfileInputHydrator;

/**
 * v1/kartellverband.profile.save: saves the KV number on a member's
 * profile.
 */
final readonly class ProfileSaveController implements OperationHandler
{
    public function __construct(private KartellverbandFacade $kartellverband) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = KvProfileInputHydrator::hydrate($body);
        if ($input instanceof HydrateKvProfileInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $saved = $this->kartellverband->setKvNumber($input->memberId, $input->kvNumber);
        if ($saved instanceof SetKvNumberFailure) {
            $problem = match (true) {
                $saved instanceof SetKvNumberDenied => Problem::permissionDenied($saved->principalIsAnonymous),
                $saved instanceof SetKvNumberRefused => match ($saved) {
                    SetKvNumberRefused::Malformed => KartellverbandModel::malformed(),
                    SetKvNumberRefused::Taken => KartellverbandModel::taken(),
                    SetKvNumberRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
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
