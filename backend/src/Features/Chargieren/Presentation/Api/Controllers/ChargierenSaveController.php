<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\DateInput;
use Kcms\Features\Chargieren\Domain\PublicApi\SaveDateDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\SaveDateFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\SaveDateRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\SaveDateUnavailable;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenDateInputHydrator;
use Kcms\Features\Chargieren\Presentation\Api\Models\HydrateChargierenDateInputFailure;

/**
 * v1/chargieren.save: creates or changes a Chargiertermin.
 */
final readonly class ChargierenSaveController implements OperationHandler
{
    public function __construct(private ChargierenFacade $chargieren) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ChargierenDateInputHydrator::hydrate($body);
        if ($input instanceof HydrateChargierenDateInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $startsAt = ChargierenModel::time($input->startsAt);
        if (null === $startsAt) {
            return Problem::badRequest('The start must be a timestamp in RFC 3339 form.')->toResponse();
        }

        $result = $this->chargieren->save(new DateInput(
            $input->id,
            $input->name,
            $startsAt,
            $input->isAllDay,
            $input->location,
            $input->dressCode,
            $input->hostId,
            $input->isCancelled,
        ));
        if ($result instanceof SaveDateFailure) {
            $problem = match (true) {
                $result instanceof SaveDateDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SaveDateRefused => match ($result) {
                    SaveDateRefused::UnknownDate => ChargierenModel::unknownDate(),
                    SaveDateRefused::NameMissing => ChargierenModel::nameMissing(),
                    SaveDateRefused::UnknownHost => ChargierenModel::unknownHost(),
                },
                $result instanceof SaveDateUnavailable => match ($result) {
                    SaveDateUnavailable::HostsUnavailable,
                    SaveDateUnavailable::MembersUnavailable,
                    SaveDateUnavailable::RandomnessFailed,
                    SaveDateUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(ChargierenModel::date($result));
    }
}
