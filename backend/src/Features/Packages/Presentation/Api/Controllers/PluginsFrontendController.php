<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\Features\Packages\Domain\PublicApi\PluginFrontendView;
use Kcms\Features\Packages\Domain\PublicApi\PluginNavigationView;
use Kcms\Features\Packages\Presentation\Api\Models\PluginFrontendList;
use Kcms\Features\Packages\Presentation\Api\Models\PluginFrontendListPluginsItem;
use Kcms\Features\Packages\Presentation\Api\Models\PluginFrontendListPluginsItemNavigationItem;
use Kcms\Features\Packages\Presentation\Api\Models\PluginsFrontendRequestHydrator;

/**
 * v1/packages.plugins.frontend: the frontend metadata of the plugins that
 * registered in this request.
 */
final readonly class PluginsFrontendController implements OperationHandler
{
    public function __construct(private PackagesFacade $packages) {}

    public function handle(Request $request): Response
    {
        PluginsFrontendRequestHydrator::hydrate($request->jsonObject());

        return Response::model(new PluginFrontendList(array_map(
            static fn (PluginFrontendView $plugin): PluginFrontendListPluginsItem => new PluginFrontendListPluginsItem(
                $plugin->id,
                $plugin->version,
                $plugin->contract,
                $plugin->entryUrl,
                array_map(
                    static fn (PluginNavigationView $entry): PluginFrontendListPluginsItemNavigationItem => new PluginFrontendListPluginsItemNavigationItem($entry->label, $entry->path),
                    $plugin->navigation,
                ),
            ),
            $this->packages->pluginFrontends(),
        )));
    }
}
