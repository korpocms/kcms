<?php

declare(strict_types=1);

namespace Kcms\Features\System\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\System\Domain\PublicApi\InfoFailure;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Presentation\Api\Models\HydrateInfoGetRequestFailure;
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
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = InfoGetRequestHydrator::hydrate($body);
        if ($input instanceof HydrateInfoGetRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $info = $this->system->info();
        if ($info instanceof InfoFailure) {
            return Problem::permissionDenied($info->principalIsAnonymous)->toResponse();
        }

        return Response::model(new SystemInfo(new SystemInfoKcms($info->kcms->version, $info->kcms->development)));
    }
}
