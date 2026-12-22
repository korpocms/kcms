<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\NotfallkontakteFacade;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ProfileFailure;
use Kcms\Features\Notfallkontakte\Presentation\Api\Models\HydrateNotfallkontakteProfileReferenceFailure;
use Kcms\Features\Notfallkontakte\Presentation\Api\Models\NotfallkontakteProfileReferenceHydrator;

/**
 * v1/notfallkontakte.profile.get: the emergency contacts of a member.
 */
final readonly class ProfileGetController implements OperationHandler
{
    public function __construct(private NotfallkontakteFacade $notfallkontakte) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = NotfallkontakteProfileReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateNotfallkontakteProfileReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $profile = $this->notfallkontakte->profile($input->memberId);
        if ($profile instanceof ProfileFailure) {
            return NotfallkontakteModel::profileFailure($profile)->toResponse();
        }

        return Response::model(NotfallkontakteModel::profile($profile));
    }
}
