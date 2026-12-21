<?php

declare(strict_types=1);

namespace Kcms\Features\System\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Presentation\Api\Models\InfoGetRequestHydrator;
use Kcms\Features\System\Presentation\Api\Models\SystemInfo;
use Kcms\Features\System\Presentation\Api\Models\SystemInfoKcms;

/**
 * v1/system.info.get: reports information about the installation, by
 * group.
 */
final readonly class InfoGetController implements OperationHandler
{
    public function __construct(private SystemFacade $system) {}

    public function handle(Request $request): Response
    {
        InfoGetRequestHydrator::hydrate($request->jsonObject());
        $info = $this->system->info();

        return Response::model(new SystemInfo(new SystemInfoKcms($info->kcms->version, $info->kcms->development)));
    }
}
