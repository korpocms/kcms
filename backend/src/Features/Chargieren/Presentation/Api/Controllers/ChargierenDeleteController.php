<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\DeleteDateDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\DeleteDateRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\DeleteDateUnavailable;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenDateIdReferenceHydrator;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenDone;
use Kcms\Features\Chargieren\Presentation\Api\Models\HydrateChargierenDateIdReferenceFailure;

/**
 * v1/chargieren.delete: deletes a Chargiertermin with its participants.
 */
final readonly class ChargierenDeleteController implements OperationHandler
{
    public function __construct(private ChargierenFacade $chargieren) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ChargierenDateIdReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateChargierenDateIdReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->chargieren->delete($input->id);
        if (null !== $result) {
            $problem = match (true) {
                $result instanceof DeleteDateDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof DeleteDateRefused => match ($result) {
                    DeleteDateRefused::UnknownDate => ChargierenModel::unknownDate(),
                },
                $result instanceof DeleteDateUnavailable => match ($result) {
                    DeleteDateUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new ChargierenDone());
    }
}
