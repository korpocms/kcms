<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\Features\Packages\Presentation\Api\Controllers\PluginDisableController;
use Kcms\Features\Packages\Presentation\Api\Controllers\PluginEnableController;
use Kcms\Features\Packages\Presentation\Api\Controllers\PluginsFrontendController;
use Kcms\Features\Packages\Presentation\Api\Controllers\PluginsListController;

/**
 * The API operations of the Packages feature (Presentation/Api/openapi.yaml).
 */
final readonly class PackagesApiEntry implements ApiRoutes
{
    public function __construct(private PackagesFacade $packages) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/packages.plugins.list', fn (): OperationHandler => new PluginsListController($this->packages));
        $operations->register('v1/packages.plugins.enable', fn (): OperationHandler => new PluginEnableController($this->packages));
        $operations->register('v1/packages.plugins.disable', fn (): OperationHandler => new PluginDisableController($this->packages));
        $operations->register('v1/packages.plugins.frontend', fn (): OperationHandler => new PluginsFrontendController($this->packages));
    }
}
