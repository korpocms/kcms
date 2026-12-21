<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationRejected;
use Kcms\Features\Registration\Presentation\Api\Models\RequestDraftHydrator;
use Kcms\Features\Registration\Presentation\Api\Models\SubmitResponse;

/**
 * v1/registration.submit: stores a registration request.
 */
final readonly class SubmitController implements OperationHandler
{
    public function __construct(private RegistrationFacade $registration) {}

    public function handle(Request $request): Response
    {
        $draft = RequestDraftHydrator::hydrate($request->jsonObject());

        try {
            $this->registration->submit($draft->email, $draft->firstName, $draft->lastName, $draft->birthday, $draft->website);
        } catch (RegistrationRejected $rejected) {
            throw RequestsModel::problem($rejected);
        }

        return Response::model(new SubmitResponse());
    }
}
