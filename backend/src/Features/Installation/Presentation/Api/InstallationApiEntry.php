<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFacade;
use Kcms\Features\Installation\Presentation\Api\Controllers\AdministratorCreateController;
use Kcms\Features\Installation\Presentation\Api\Controllers\ClaimController;
use Kcms\Features\Installation\Presentation\Api\Controllers\DatabaseConfigureController;
use Kcms\Features\Installation\Presentation\Api\Controllers\MigrateController;
use Kcms\Features\Installation\Presentation\Api\Controllers\StatusController;

/**
 * The API operations of the Installation feature
 * (api/features/installation.yaml).
 */
final readonly class InstallationApiEntry implements ApiRoutes
{
    public function __construct(private InstallationFacade $installation) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/installation.status', fn (): OperationHandler => new StatusController($this->installation));
        $operations->register('v1/installation.claim', fn (): OperationHandler => new ClaimController($this->installation));
        $operations->register('v1/installation.database.configure', fn (): OperationHandler => new DatabaseConfigureController($this->installation));
        $operations->register('v1/installation.migrate', fn (): OperationHandler => new MigrateController($this->installation));
        $operations->register('v1/installation.administrator.create', fn (): OperationHandler => new AdministratorCreateController($this->installation));
    }
}
