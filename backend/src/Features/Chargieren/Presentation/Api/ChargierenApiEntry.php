<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenAddParticipantsController;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenChoicesController;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenDeleteController;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenGetController;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenListController;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenRemoveParticipantController;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenSaveController;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenSignOffController;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenSignUpController;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenVisitsController;

/**
 * The API operations of the Chargieren feature (Presentation/Api/openapi.yaml).
 */
final readonly class ChargierenApiEntry implements ApiRoutes
{
    public function __construct(private ChargierenFacade $chargieren) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/chargieren.list', fn (): OperationHandler => new ChargierenListController($this->chargieren));
        $operations->register('v1/chargieren.get', fn (): OperationHandler => new ChargierenGetController($this->chargieren));
        $operations->register('v1/chargieren.save', fn (): OperationHandler => new ChargierenSaveController($this->chargieren));
        $operations->register('v1/chargieren.delete', fn (): OperationHandler => new ChargierenDeleteController($this->chargieren));
        $operations->register('v1/chargieren.choices', fn (): OperationHandler => new ChargierenChoicesController($this->chargieren));
        $operations->register('v1/chargieren.visits', fn (): OperationHandler => new ChargierenVisitsController($this->chargieren));
        $operations->register('v1/chargieren.signUp', fn (): OperationHandler => new ChargierenSignUpController($this->chargieren));
        $operations->register('v1/chargieren.signOff', fn (): OperationHandler => new ChargierenSignOffController($this->chargieren));
        $operations->register('v1/chargieren.addParticipants', fn (): OperationHandler => new ChargierenAddParticipantsController($this->chargieren));
        $operations->register('v1/chargieren.removeParticipant', fn (): OperationHandler => new ChargierenRemoveParticipantController($this->chargieren));
    }
}
