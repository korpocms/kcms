<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\Features\Packages\Presentation\Api\Models\PluginList;
use Kcms\Features\Packages\Presentation\Api\Models\PluginsListRequestHydrator;

/**
 * v1/packages.plugins.list: the plugins of the installation.
 */
final readonly class PluginsListController implements OperationHandler
{
    public function __construct(private PackagesFacade $packages) {}

    public function handle(Request $request): Response
    {
        PluginsListRequestHydrator::hydrate($request->jsonObject());

        return Response::model(new PluginList(array_map(PluginModel::of(...), $this->packages->plugins())));
    }
}
