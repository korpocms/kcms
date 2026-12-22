<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieFacade;
use Kcms\Features\Bierfamilie\Domain\PublicApi\SetLeibburschDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\SetLeibburschFailure;
use Kcms\Features\Bierfamilie\Domain\PublicApi\SetLeibburschRefused;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\HydrateLeibburschInputFailure;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\LeibburschInputHydrator;

/**
 * v1/bierfamilie.leibbursch.set: sets or removes a member's Leibbursch.
 */
final readonly class LeibburschSetController implements OperationHandler
{
    public function __construct(private BierfamilieFacade $bierfamilie) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = LeibburschInputHydrator::hydrate($body);
        if ($input instanceof HydrateLeibburschInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $profile = $this->bierfamilie->setLeibbursch($input->memberId, $input->leibburschId, $input->since);
        if ($profile instanceof SetLeibburschFailure) {
            $problem = match (true) {
                $profile instanceof SetLeibburschDenied => Problem::permissionDenied($profile->principalIsAnonymous),
                $profile instanceof SetLeibburschRefused => match ($profile) {
                    SetLeibburschRefused::UnknownMember => BierfamilieModel::unknownMember(),
                    SetLeibburschRefused::SelfAsLeibbursch => BierfamilieModel::selfAsLeibbursch(),
                    SetLeibburschRefused::LeibfuxAsLeibbursch => BierfamilieModel::leibfuxAsLeibbursch(),
                    SetLeibburschRefused::MissingSince => BierfamilieModel::missingSince(),
                    SetLeibburschRefused::DatabaseFailed, SetLeibburschRefused::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(BierfamilieModel::profile($profile));
    }
}
