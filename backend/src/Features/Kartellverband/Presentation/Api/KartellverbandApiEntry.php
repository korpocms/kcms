<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Kartellverband\Presentation\Api\Controllers\ProfileGetController;
use Kcms\Features\Kartellverband\Presentation\Api\Controllers\ProfileSaveController;

/**
 * The API operations of the Kartellverband feature
 * (Presentation/Api/openapi.yaml).
 */
final readonly class KartellverbandApiEntry implements ApiRoutes
{
    public function __construct(private KartellverbandFacade $kartellverband) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/kartellverband.profile.get', fn (): OperationHandler => new ProfileGetController($this->kartellverband));
        $operations->register('v1/kartellverband.profile.save', fn (): OperationHandler => new ProfileSaveController($this->kartellverband));
    }
}
