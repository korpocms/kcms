<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\ListDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\ListFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\ListRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\ListUnavailable;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenDayRangeHydrator;
use Kcms\Features\Chargieren\Presentation\Api\Models\HydrateChargierenDayRangeFailure;

/**
 * v1/chargieren.list: the Chargiertermine of a range of days.
 */
final readonly class ChargierenListController implements OperationHandler
{
    public function __construct(private ChargierenFacade $chargieren) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ChargierenDayRangeHydrator::hydrate($body);
        if ($input instanceof HydrateChargierenDayRangeFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->chargieren->list($input->from, $input->to);
        if ($result instanceof ListFailure) {
            $problem = match (true) {
                $result instanceof ListDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof ListRefused => match ($result) {
                    ListRefused::InvalidRange => ChargierenModel::invalidRange(),
                },
                $result instanceof ListUnavailable => match ($result) {
                    ListUnavailable::HostsUnavailable,
                    ListUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(ChargierenModel::dates($result));
    }
}
