<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenChoicesController;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenDeleteController;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenGetController;
use Kcms\Features\Chargieren\Presentation\Api\Controllers\ChargierenSaveController;

/**
 * The API operations of the Chargieren feature (Presentation/Api/openapi.yaml).
 */
final readonly class ChargierenApiEntry implements ApiRoutes
{
    public function __construct(private ChargierenFacade $chargieren) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/chargieren.get', fn (): OperationHandler => new ChargierenGetController($this->chargieren));
        $operations->register('v1/chargieren.save', fn (): OperationHandler => new ChargierenSaveController($this->chargieren));
        $operations->register('v1/chargieren.delete', fn (): OperationHandler => new ChargierenDeleteController($this->chargieren));
        $operations->register('v1/chargieren.choices', fn (): OperationHandler => new ChargierenChoicesController($this->chargieren));
    }
}
