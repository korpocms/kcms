<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFailed;
use Kcms\Features\Packages\Presentation\Api\Models\PluginReferenceHydrator;

/**
 * v1/packages.plugins.enable: checks, migrates, and enables a plugin.
 */
final readonly class PluginEnableController implements OperationHandler
{
    public function __construct(private PackagesFacade $packages) {}

    public function handle(Request $request): Response
    {
        $reference = PluginReferenceHydrator::hydrate($request->jsonObject());

        try {
            return Response::model(PluginModel::of($this->packages->enablePlugin($reference->id)));
        } catch (PackagesFailed $failed) {
            throw PluginModel::problem($failed);
        }
    }
}
