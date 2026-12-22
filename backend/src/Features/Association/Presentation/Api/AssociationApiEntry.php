<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Presentation\Api\Controllers\NameGetController;
use Kcms\Features\Association\Presentation\Api\Controllers\SettingsGetController;
use Kcms\Features\Association\Presentation\Api\Controllers\SettingsSaveController;

/**
 * The API operations of the Association feature (Presentation/Api/openapi.yaml).
 */
final readonly class AssociationApiEntry implements ApiRoutes
{
    public function __construct(private AssociationFacade $association) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/association.name.get', fn (): OperationHandler => new NameGetController($this->association));
        $operations->register('v1/association.settings.get', fn (): OperationHandler => new SettingsGetController($this->association));
        $operations->register('v1/association.settings.save', fn (): OperationHandler => new SettingsSaveController($this->association));
    }
}
