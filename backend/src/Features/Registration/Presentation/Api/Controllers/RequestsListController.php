<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Presentation\Api\Models\RequestsListRequestHydrator;

/**
 * v1/registration.requests.list: the open or the archived registration requests.
 */
final readonly class RequestsListController implements OperationHandler
{
    public function __construct(private RegistrationFacade $registration) {}

    public function handle(Request $request): Response
    {
        $input = RequestsListRequestHydrator::hydrate($request->jsonObject());

        return Response::model(RequestsModel::list($this->registration, true === $input->archived));
    }
}
