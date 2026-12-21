<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Presentation\Api\Controllers\MemberChoicesController;
use Kcms\Features\Registration\Presentation\Api\Controllers\RequestsArchiveController;
use Kcms\Features\Registration\Presentation\Api\Controllers\RequestsCreateController;
use Kcms\Features\Registration\Presentation\Api\Controllers\RequestsListController;
use Kcms\Features\Registration\Presentation\Api\Controllers\RequestsRestoreController;
use Kcms\Features\Registration\Presentation\Api\Controllers\SubmitController;

/**
 * The API operations of the Registration feature (Presentation/Api/openapi.yaml).
 */
final readonly class RegistrationApiEntry implements ApiRoutes
{
    public function __construct(private RegistrationFacade $registration) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/registration.submit', fn (): OperationHandler => new SubmitController($this->registration));
        $operations->register('v1/registration.requests.list', fn (): OperationHandler => new RequestsListController($this->registration));
        $operations->register('v1/registration.requests.create', fn (): OperationHandler => new RequestsCreateController($this->registration));
        $operations->register('v1/registration.memberChoices', fn (): OperationHandler => new MemberChoicesController($this->registration));
        $operations->register('v1/registration.requests.archive', fn (): OperationHandler => new RequestsArchiveController($this->registration));
        $operations->register('v1/registration.requests.restore', fn (): OperationHandler => new RequestsRestoreController($this->registration));
    }
}
