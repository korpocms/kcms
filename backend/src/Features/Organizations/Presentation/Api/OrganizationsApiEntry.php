<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Presentation\Api\Controllers\ColoursDeleteController;
use Kcms\Features\Organizations\Presentation\Api\Controllers\ColoursListController;
use Kcms\Features\Organizations\Presentation\Api\Controllers\ColoursSaveController;
use Kcms\Features\Organizations\Presentation\Api\Controllers\OrganizationsDeleteController;
use Kcms\Features\Organizations\Presentation\Api\Controllers\OrganizationsGetController;
use Kcms\Features\Organizations\Presentation\Api\Controllers\OrganizationsImportApplyController;
use Kcms\Features\Organizations\Presentation\Api\Controllers\OrganizationsImportPreviewController;
use Kcms\Features\Organizations\Presentation\Api\Controllers\OrganizationsListController;
use Kcms\Features\Organizations\Presentation\Api\Controllers\OrganizationsSaveController;

/**
 * The API operations of the Organizations feature (Presentation/Api/openapi.yaml).
 */
final readonly class OrganizationsApiEntry implements ApiRoutes
{
    public function __construct(private OrganizationsFacade $organizations) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/organizations.list', fn (): OperationHandler => new OrganizationsListController($this->organizations));
        $operations->register('v1/organizations.get', fn (): OperationHandler => new OrganizationsGetController($this->organizations));
        $operations->register('v1/organizations.save', fn (): OperationHandler => new OrganizationsSaveController($this->organizations));
        $operations->register('v1/organizations.delete', fn (): OperationHandler => new OrganizationsDeleteController($this->organizations));
        $operations->register('v1/organizations.import.preview', fn (): OperationHandler => new OrganizationsImportPreviewController($this->organizations), upload: true);
        $operations->register('v1/organizations.import.apply', fn (): OperationHandler => new OrganizationsImportApplyController($this->organizations), upload: true);
        $operations->register('v1/organizations.colours.list', fn (): OperationHandler => new ColoursListController($this->organizations));
        $operations->register('v1/organizations.colours.save', fn (): OperationHandler => new ColoursSaveController($this->organizations));
        $operations->register('v1/organizations.colours.delete', fn (): OperationHandler => new ColoursDeleteController($this->organizations));
    }
}
