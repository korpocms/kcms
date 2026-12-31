<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\Features\Packages\Presentation\Api\Controllers\UpdatesCheckController;
use Kcms\Features\Packages\Presentation\Api\Controllers\UpdatesGetController;
use Kcms\Features\Packages\Presentation\Api\Controllers\UpdatesInstallController;
use Kcms\Features\Packages\Presentation\Api\Controllers\UpdatesModeSaveController;

/**
 * The API operations of the Packages feature (Presentation/Api/openapi.yaml).
 */
final readonly class PackagesApiEntry implements ApiRoutes
{
    public function __construct(private PackagesFacade $packages) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/packages.updates.get', fn (): OperationHandler => new UpdatesGetController($this->packages));
        $operations->register('v1/packages.updates.check', fn (): OperationHandler => new UpdatesCheckController($this->packages));
        $operations->register('v1/packages.updates.install', fn (): OperationHandler => new UpdatesInstallController($this->packages));
        $operations->register('v1/packages.updates.mode.save', fn (): OperationHandler => new UpdatesModeSaveController($this->packages));
    }
}
